import { adminAuth, syncLimit } from '../security';
import { pipeline } from 'node:stream';
import { handle } from '../handle';
import fetch from '../fetch';
import { config } from '../config';
import { Router } from 'express';
import type { Response } from 'express';
import { dbGet } from '../database';
import { pollFrigate } from '../services/poll';
import { fetchWeather } from '../services/weather';
import { frigateBase, frigateHdrs } from '../services/frigate';
const app = Router();
app.param('cam', (_req, res, next, value) => {
	if (!config.camera || value !== config.camera) return res.sendStatus(404);
	next();
});
app.param('id', (_req, res, next, value) => {
	if (!/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,255}$/.test(value)) return res.sendStatus(400);
	next();
});
app.get(
	'/api',
	handle(async (_req, res) => {
		const base = frigateBase();
		if (!base) return res.status(503).json({ ok: false, error: 'Frigate host not configured' });
		try {
			const r = await fetch(`${base}/api/version`, { headers: frigateHdrs(), timeout: 10000 });
			if (!r.ok) throw new Error(`HTTP ${r.status}`);
			const v = await r.json();
			res.json({ ok: true, version: typeof v === 'string' ? v : v.version || 'connected' });
		} catch (err) {
			res.status(503).json({ ok: false, error: 'Service unavailable' });
		}
	})
);

app.post(
	'/api/frigate/sync',
	...adminAuth,
	syncLimit,
	handle(async (_req, res) => {
		res.json({ ok: true, message: 'Sync started' });
		pollFrigate();
	})
);

// ─────────────────────────────────────────────
// Proxy helpers — camera stream / snapshots / clips
// ─────────────────────────────────────────────
async function proxyImg(frigPath: string, res: Response, cache = 'no-cache,no-store') {
	const base = frigateBase();
	if (!base) return res.status(503).send('Not configured');
	try {
		const r = await fetch(`${base}${frigPath}`, { headers: frigateHdrs(), timeout: 15000 });
		if (!r.ok) throw new Error(`HTTP ${r.status}`);
		res.set('Content-Type', 'image/jpeg');
		res.set('Cache-Control', cache);
		pipeline(r.body, res, err => {
			if (err && !res.destroyed) res.destroy();
		});
	} catch (err) {
		res.status(503).send('Service unavailable');
	}
}

app.get(['/api/camera/:cam/latest.jpg', '/api/:cam/latest.jpg'], (req, res) =>
	proxyImg(`/api/${req.params.cam}/latest.jpg`, res)
);

app.get(
	'/api/weather',
	handle(async (req, res) => {
		const w = await fetchWeather();
		if (!w) return res.status(503).json({ ok: false, error: 'HA_URL ir HA_TOKEN nenustatyti' });
		res.json({ ok: true, ...w });
	})
);

app.get(
	'/api/:cam',
	handle(async (req, res) => {
		const base = frigateBase();
		if (!base) return res.status(503).send('Not configured');
		try {
			const r = await fetch(`${base}/api/${req.params.cam}`, {
				headers: frigateHdrs(),
				timeout: 15000,
			});
			if (!r.ok) throw new Error(`HTTP ${r.status}`);
			res.set(
				'Content-Type',
				/^multipart\/x-mixed-replace;\s*boundary=[a-z0-9_-]+$/i.test(
					r.headers.get('content-type') || ''
				)
					? r.headers.get('content-type')!
					: 'multipart/x-mixed-replace;boundary=frame'
			);
			res.set('Cache-Control', 'private, no-store');
			res.set('Connection', 'keep-alive');
			pipeline(r.body, res, err => {
				if (err && !res.destroyed) res.destroy();
			});
		} catch (err) {
			res.status(503).send('Service unavailable');
		}
	})
);

const knownVideo: import('express').RequestHandler = (req, res, next) => {
	const row = dbGet("SELECT camera FROM sightings WHERE source='video' AND id=?", [req.params.id]);
	if (!row || (config.camera && config.camera !== row.camera)) return res.sendStatus(404);
	next();
};
app.get('/api/events/:id/snapshot.jpg', knownVideo, (req, res) =>
	proxyImg(`/api/events/${req.params.id}/snapshot.jpg`, res, 'private, no-store')
);

app.get(
	'/api/events/:id/clip.mp4',
	knownVideo,
	handle(async (req, res) => {
		const base = frigateBase();
		if (!base) return res.status(503).send('Not configured');
		try {
			const hdrs: Record<string, string> = { ...frigateHdrs() };
			if (req.headers.range) hdrs.Range = req.headers.range;
			const r = await fetch(`${base}/api/events/${req.params.id}/clip.mp4`, {
				headers: hdrs,
				timeout: 15000,
			});
			res.status(r.status);
			res.set('Content-Type', 'video/mp4');
			res.set('Accept-Ranges', 'bytes');
			const cl = r.headers.get('content-length');
			const cr = r.headers.get('content-range');
			if (cl) res.set('Content-Length', cl);
			if (cr) res.set('Content-Range', cr);
			res.set('Cache-Control', 'private, no-store');
			pipeline(r.body, res, err => {
				if (err && !res.destroyed) res.destroy();
			});
		} catch (err) {
			res.status(503).send('Service unavailable');
		}
	})
);

// ─────────────────────────────────────────────
// BirdNET-Go — single info endpoint + media proxies
// ─────────────────────────────────────────────

// GET /api/events/:id/birdnet — all BirdNET metadata in one JSON response
app.get('/api/events/:id/birdnet', (req, res) => {
	const row = dbGet(
		'SELECT id, source, scientific_name, clip_name, bird_image_url, birdnet_id FROM sightings WHERE id = ?',
		[req.params.id]
	);
	if (!row || (row.source !== 'audio' && !String(row.id).startsWith('birdnet_'))) {
		return res.status(404).json({ ok: false, error: 'Not an audio sighting' });
	}
	const hasMedia = !!(row.birdnet_id || row.clip_name);
	res.json({
		ok: true,
		birdnetId: row.birdnet_id ?? null,
		scientificName: row.scientific_name ?? null,
		birdImageUrl: row.bird_image_url ?? null,
		clipName: row.clip_name ?? null,
		audioUrl: hasMedia ? `/api/events/${row.id}/audio` : null,
		spectrogramUrl: hasMedia ? `/api/events/${row.id}/spectrogram` : null,
	});
});

// GET /api/events/:id/audio — proxy to BirdNET-Go API by birdnet_id
app.get(
	'/api/events/:id/audio',
	handle(async (req, res) => {
		const birdnetHost = config.birdnetHost;
		const row = dbGet('SELECT birdnet_id FROM sightings WHERE id = ?', [req.params.id]);

		if (!row) return res.status(404).json({ error: 'Sighting not found' });
		if (!birdnetHost || !/^[1-9][0-9]*$/.test(String(row.birdnet_id))) {
			return res
				.status(404)
				.json({ error: 'Audio not available — BirdNET-Go not configured or detection ID missing' });
		}

		try {
			const r = await fetch(`${birdnetHost}/api/v2/audio/${row.birdnet_id}`, { timeout: 15000 });
			if (!r.ok) throw new Error(`HTTP ${r.status}`);
			res.set(
				'Content-Type',
				/^audio\/[a-z0-9.+-]+$/i.test(r.headers.get('content-type') || '')
					? r.headers.get('content-type')!
					: 'audio/wav'
			);
			res.set('Cache-Control', 'private, no-store');
			pipeline(r.body, res, err => {
				if (err && !res.destroyed) res.destroy();
			});
		} catch (err) {
			if (!res.headersSent) res.status(502).json({ error: 'BirdNET-Go unavailable' });
		}
	})
);

// GET /api/events/:id/spectrogram — proxy to BirdNET-Go API by birdnet_id
app.get(
	'/api/events/:id/spectrogram',
	handle(async (req, res) => {
		const birdnetHost = config.birdnetHost;
		const row = dbGet('SELECT birdnet_id FROM sightings WHERE id = ?', [req.params.id]);

		if (!row) return res.status(404).json({ error: 'Sighting not found' });
		if (!birdnetHost || !/^[1-9][0-9]*$/.test(String(row.birdnet_id))) {
			return res.status(404).json({
				error: 'Spectrogram not available — BirdNET-Go not configured or detection ID missing',
			});
		}

		try {
			const r = await fetch(`${birdnetHost}/api/v2/spectrogram/${row.birdnet_id}?size=lg`, {
				timeout: 15000,
			});
			if (!r.ok) throw new Error(`HTTP ${r.status}`);
			res.set('Content-Type', 'image/png');
			res.set('Cache-Control', 'private, no-store');
			pipeline(r.body, res, err => {
				if (err && !res.destroyed) res.destroy();
			});
		} catch (err) {
			if (!res.headersSent) res.status(502).json({ error: 'BirdNET-Go unavailable' });
		}
	})
);

export default app;
