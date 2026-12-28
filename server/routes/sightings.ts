import { config } from '../config';
import { Router } from 'express';
import { dbAll, dbGet, normalizeSighting, type SightingRow } from '../database';
import { buildExclusionSql } from '../database/exclusions';
const app = Router();
app.get('/api/config', (_req, res) => {
	const c = config;
	res.json({
		camera: c.camera,
		minConfidence: c.minConfidence,
	});
});

// ─────────────────────────────────────────────
// REST — sightings
// ─────────────────────────────────────────────
app.get('/api/events', (req, res) => {
	const excl = buildExclusionSql();
	const minScore = config.minConfidence / 100;
	const days = Number(req.query.days ?? 7);
	const limit = Math.min(Number(req.query.limit ?? 500), 5000);
	const offset = Number(req.query.offset ?? 0);
	const now = Math.floor(Date.now() / 1000);
	const after = days > 0 ? now - days * 86400 : 0;

	let sql = 'SELECT * FROM sightings WHERE score >= ?' + excl.sql;
	const params = [minScore, ...excl.params];
	if (after > 0) {
		sql += ' AND start_time >= ?';
		params.push(after);
	}
	sql += ' ORDER BY start_time DESC LIMIT ? OFFSET ?';
	params.push(limit, offset);

	res.json(dbAll<SightingRow>(sql, params).map(normalizeSighting));
});
app.get('/api/birds', (req, res) => {
	const excl = buildExclusionSql();
	const minScore = config.minConfidence / 100;
	const days = Number(req.query.days ?? 90);
	const now = Math.floor(Date.now() / 1000);
	const after = days > 0 ? now - days * 86400 : 0;

	let sql = `
    SELECT species, COUNT(*) AS count, MAX(start_time) AS last_seen, MAX(score) AS best_score
    FROM sightings WHERE score >= ?${excl.sql}
  `;
	const params = [minScore, ...excl.params];
	if (after > 0) {
		sql += ' AND start_time >= ?';
		params.push(after);
	}
	sql += ' GROUP BY species ORDER BY count DESC';

	const rows = dbAll(sql, params);

	const result = rows.map(row => {
		const ex = dbGet(
			`SELECT id FROM sightings WHERE species = ? AND has_snapshot = 1 AND score >= ?${excl.sql} ORDER BY start_time DESC LIMIT 1`,
			[row.species, minScore, ...excl.params]
		);
		return { ...row, example_id: ex ? ex.id : null };
	});

	res.json(result);
});

export default app;
