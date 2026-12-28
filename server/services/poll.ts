import fetch from '../fetch';
import { config } from '../config';
import { log } from '../log';
import { WIKI_UA } from '../config';
import { broadcast } from '../socket';
import type { Detection } from '../types';
import { dbGet, dbRun, dbTransaction, upsertSighting, deletedSightingIds } from '../database';
import { isExcluded } from '../database/exclusions';
import { rowFromEvent, rowFromBirdNetApi } from './detections';
import { frigateBase, frigateHdrs } from './frigate';
let birdnetPollRunning = false;

// In-memory cache: scientific name → Wikipedia image URL (null = not found)
const _birdImageCache: Record<string, string | null> = Object.create(null);

async function fetchBirdImageUrl(scientificName: string) {
	if (!scientificName) return null;
	if (_birdImageCache[scientificName] !== undefined) return _birdImageCache[scientificName];

	// Check species_cache DB first
	const cached = dbGet<{ photo_url: string | null }>(
		'SELECT photo_url FROM species_cache WHERE species = ?',
		[scientificName]
	);
	if (cached) {
		_birdImageCache[scientificName] = cached.photo_url || null;
		return _birdImageCache[scientificName];
	}

	try {
		const title = scientificName.replace(/ /g, '_');
		const r = await fetch(
			`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
			{ headers: { 'User-Agent': WIKI_UA }, timeout: 5000 }
		);
		const url = r.ok ? ((await r.json()).originalimage?.source ?? null) : null;
		_birdImageCache[scientificName] = url;
		if (url) {
			dbRun(
				`INSERT INTO species_cache (species, photo_url) VALUES (?, ?)
				 ON CONFLICT(species) DO UPDATE SET photo_url = excluded.photo_url`,
				[scientificName, url]
			);
		}
		return url;
	} catch {
		_birdImageCache[scientificName] = null;
		return null;
	}
}

export async function pollBirdNet() {
	if (birdnetPollRunning) return;
	const birdnetHost = config.birdnetHost;
	if (!birdnetHost) return;

	birdnetPollRunning = true;
	try {
		// Fetch last 24 h of detections; sortBy=date_desc gives newest first
		const r = await fetch(`${birdnetHost}/api/v2/detections?limit=200&duration=24&sortOrder=desc`, {
			timeout: 15000,
		});
		if (!r.ok) throw new Error(`HTTP ${r.status}`);
		const data = await r.json();

		// Handle both flat array and wrapped { data: [...] } (v2 API) or { detections: [...] }
		const detections = Array.isArray(data)
			? data
			: (data.data ?? data.detections ?? data.results ?? []);

		let newCount = 0;
		const freshRows: Detection[] = [];

		const minScore = config.minConfidence / 100;

		dbTransaction(() => {
			for (const det of detections) {
				if (!det.commonName) continue;
				const row = rowFromBirdNetApi(det);
				if (row.score < minScore) continue;
				if (deletedSightingIds.has(row.id)) continue;
				const isNew = !dbGet('SELECT id FROM sightings WHERE id = ? LIMIT 1', [row.id]);
				upsertSighting(row);
				if (isNew) {
					newCount++;
					freshRows.push(row);
				}
			}
		});

		if (newCount > 0) {
			log(`[birdnet poll] ${newCount} new detections (${detections.length} fetched)`);
			const visibleFreshBirdnet = freshRows.filter(
				r => r.score >= config.minConfidence / 100 && !isExcluded(r)
			);
			if (visibleFreshBirdnet.length > 0)
				broadcast({ type: 'new_sightings', sightings: visibleFreshBirdnet.slice(0, 5) });

			// Async: fetch Wikipedia images for new species (don't block poll)
			(async () => {
				for (const row of freshRows) {
					if (row.bird_image_url || !row.scientific_name) continue;
					const url = await fetchBirdImageUrl(row.scientific_name);
					if (url) dbRun('UPDATE sightings SET bird_image_url = ? WHERE id = ?', [url, row.id]);
				}
			})().catch(err => log('image.update', 'error', err));
		}
	} catch (err) {
		log('[birdnet poll]', 'error', err);
	} finally {
		birdnetPollRunning = false;
	}
}

// ─────────────────────────────────────────────
// HTTP Frigate poll (startup backfill + manual sync)
// ─────────────────────────────────────────────
let pollRunning = false;

export async function pollFrigate() {
	if (pollRunning) return;
	const base = frigateBase();
	if (!base) return;

	pollRunning = true;
	try {
		const after = Math.floor(Date.now() / 1000) - 30 * 86400;
		const r = await fetch(`${base}/api/events?labels=bird&limit=2000&after=${after}`, {
			headers: frigateHdrs(),
			timeout: 15000,
		});
		if (!r.ok) throw new Error(`HTTP ${r.status}`);
		const events = await r.json();

		let newCount = 0;
		const freshRows: Detection[] = [];

		dbTransaction(() => {
			for (const ev of events) {
				if (!ev.id || (config.camera && ev.camera !== config.camera)) continue;
				const row = rowFromEvent(ev);
				if (deletedSightingIds.has(row.id)) continue;
				const isNew = !dbGet('SELECT id FROM sightings WHERE id = ? LIMIT 1', [row.id]);
				upsertSighting(row);
				if (isNew) {
					newCount++;
					freshRows.push(row);
				}
			}
		});

		log(`[poll] ${events.length} events from Frigate, ${newCount} new`);
		broadcast({ type: 'poll', newCount, total: events.length });
		if (newCount > 0) {
			const visibleFresh = freshRows.filter(
				r => r.score >= config.minConfidence / 100 && !isExcluded(r)
			);
			if (visibleFresh.length > 0)
				broadcast({ type: 'new_sightings', sightings: visibleFresh.slice(0, 5) });
		}
		broadcast({ type: 'status', frigate: 'ok', camera: config.camera });
	} catch (err) {
		log('[poll]', 'error', err);
		broadcast({ type: 'status', frigate: 'error', error: 'Service unavailable' });
	} finally {
		pollRunning = false;
	}
}
