import { handle } from '../handle';
import fetch from '../fetch';
import { config } from '../config';
import { log } from '../log';
import { Router } from 'express';
import { WIKI_UA } from '../config';
import { dbGet, dbRun } from '../database';
const app = Router();
app.get(
	'/api/species/:name/info',
	handle(async (req, res) => {
		const name = req.params.name;
		const language = req.query.lang === 'lt' ? 'lt' : 'en';
		const languageName = language === 'lt' ? 'Lithuanian' : 'English';
		const cached = dbGet<{ info: string }>(
			'SELECT info FROM species_descriptions WHERE species = ? AND language = ?',
			[name, language]
		);
		if (cached) {
			const info = JSON.parse(cached.info);
			// Don't serve stale empty cache — fall through to re-fetch
			if (Object.keys(info).length > 0) return res.json({ ok: true, info, cached: true });
		}

		const cfg = config;
		const ollamaHost = cfg.ollamaHost;
		const ollamaModel = cfg.ollamaModel || 'gemma3:4b';

		try {
			const r = await fetch(`${ollamaHost}/api/chat`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					model: ollamaModel,
					stream: false,
					messages: [
						{
							role: 'system',
							content:
								'You are an ornithologist. Write values in ' +
								languageName +
								' except for the scientific name. Reply ONLY with a JSON object (no markdown). Shape: {"habitat":"","diet":"","size":"","plumage":"","song":"","best_season":"","conservation_status":"","range":"","fun_fact":"","latin_name":""}',
						},
						{ role: 'user', content: `Bird species: ${name}` },
					],
				}),
			});
			const d = await r.json();
			const raw = d.message?.content || '';

			// Extract first {...} block to handle any surrounding text/markdown
			const match = raw.match(/\{[\s\S]*\}/);
			let info = {};
			if (match) {
				try {
					info = JSON.parse(match[0]);
				} catch (e) {
					log('ai.invalid_response', 'warn');
				}
			} else {
				log('ai.invalid_response', 'warn');
			}

			// Only cache if we actually got data — don't lock in an empty result
			if (Object.keys(info).length > 0) {
				dbRun(
					'INSERT INTO species_descriptions (species, language, info) VALUES (?, ?, ?) ON CONFLICT(species, language) DO UPDATE SET info=excluded.info',
					[name, language, JSON.stringify(info)]
				);
			}
			res.json({ ok: true, info, cached: false });
		} catch (err) {
			res.status(500).json({ ok: false, error: 'Service unavailable' });
		}
	})
);

// ─────────────────────────────────────────────
// Species photo (Wikipedia, cached in DB)
// ─────────────────────────────────────────────
app.get(
	'/api/species/:name/photo',
	handle(async (req, res) => {
		const name = req.params.name;

		const cached = dbGet('SELECT photo_url FROM species_cache WHERE species = ?', [name]);
		if (cached && cached.photo_url)
			return res.json({ ok: true, photoUrl: cached.photo_url, cached: true });

		try {
			const wikiTitle = name.replace(/ /g, '_');
			const r = await fetch(
				`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiTitle)}`,
				{
					headers: {
						'User-Agent': WIKI_UA,
					},
				}
			);
			if (!r.ok) return res.json({ ok: false, photoUrl: null });

			const d = await r.json();
			const photoUrl = d.originalimage?.source || d.thumbnail?.source || null;

			if (photoUrl) {
				// Upsert into species_cache, preserving any existing info
				dbRun(
					`
        INSERT INTO species_cache (species, photo_url) VALUES (?, ?)
        ON CONFLICT(species) DO UPDATE SET photo_url = excluded.photo_url
      `,
					[name, photoUrl]
				);
			}

			res.json({ ok: !!photoUrl, photoUrl: photoUrl || null });
		} catch (err) {
			res.status(500).json({ ok: false, error: 'Service unavailable', photoUrl: null });
		}
	})
);

export default app;
