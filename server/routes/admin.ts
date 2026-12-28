import { adminAuth } from '../security';
import { log } from '../log';
import { Router } from 'express';

import {
	dbAll,
	dbRun,
	dbTransaction,
	dbGet,
	deletedSightingIds,
	normalizeSighting,
	type SightingRow,
} from '../database';
import { loadExclusions } from '../database/exclusions';
const app = Router();
function remove(ids: string[]) {
	const placeholders = ids.map(() => '?').join(',');
	const rows = ids.map(() => '(?)').join(',');
	dbTransaction(() => {
		dbRun(`DELETE FROM sightings WHERE id IN (${placeholders})`, ids);
		dbRun(`INSERT OR IGNORE INTO deleted_sightings (id) VALUES ${rows}`, ids);
	});
	ids.forEach(id => deletedSightingIds.add(id));
	log('sighting.deleted');
}
app.delete('/api/events/:id', ...adminAuth, (req, res) => {
	const id = req.params.id;
	if (!dbGet('SELECT id FROM sightings WHERE id = ?', [id]))
		return res.status(404).json({ ok: false, error: 'Stebėjimas nerastas' });
	remove([id]);
	res.json({ ok: true });
});
app.delete('/api/events', ...adminAuth, (req, res) => {
	const ids = req.body?.ids;
	if (
		!Array.isArray(ids) ||
		!ids.length ||
		ids.length > 2000 ||
		ids.some(id => typeof id !== 'string' || !id.length || id.length > 256)
	)
		return res.status(400).json({ ok: false, error: 'Invalid IDs' });
	remove(ids);
	res.json({ ok: true, deleted: ids.length });
});
// ─────────────────────────────────────────────
// Admin — species exclusions
// ─────────────────────────────────────────────
app.get('/api/admin/exclusions', ...adminAuth, (_req, res) => {
	res.json(
		dbAll('SELECT species, exclude_video, exclude_audio FROM species_exclusions ORDER BY species')
	);
});

app.post('/api/admin/exclusions', ...adminAuth, (req, res) => {
	const { species, video, audio } = req.body || {};
	if (
		typeof species !== 'string' ||
		!species.trim() ||
		species.length > 256 ||
		typeof video !== 'boolean' ||
		typeof audio !== 'boolean'
	)
		return res.status(400).json({ ok: false, error: 'Trūksta rūšies' });
	dbRun(
		`INSERT INTO species_exclusions (species, exclude_video, exclude_audio) VALUES (?, ?, ?)
     ON CONFLICT(species) DO UPDATE SET exclude_video = excluded.exclude_video, exclude_audio = excluded.exclude_audio`,
		[species, video ? 1 : 0, audio ? 1 : 0]
	);
	loadExclusions();
	res.json({ ok: true });
});

app.delete('/api/admin/exclusions/:species', ...adminAuth, (req, res) => {
	dbRun('DELETE FROM species_exclusions WHERE species = ?', [req.params.species]);
	loadExclusions();
	res.json({ ok: true });
});

// ─────────────────────────────────────────────
// Admin — events (no exclusion filter, all sightings)
// ─────────────────────────────────────────────
app.get('/api/admin/events', ...adminAuth, (req, res) => {
	const days = Number(req.query.days ?? 1);
	const now = Math.floor(Date.now() / 1000);
	const after = days > 0 ? now - days * 86400 : 0;
	let sql = 'SELECT * FROM sightings WHERE 1=1';
	const params: number[] = [];
	if (after > 0) {
		sql += ' AND start_time >= ?';
		params.push(after);
	}
	sql += ' ORDER BY start_time DESC LIMIT 2000';
	res.json(dbAll<SightingRow>(sql, params).map(normalizeSighting));
});

export default app;
