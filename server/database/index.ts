import { log } from '../log';
import fs from 'node:fs';
import path from 'node:path';
import initSqlJs, { type Database, type SqlValue } from 'sql.js';
import { DATA_DIR } from '../config';
import type { Detection } from '../types';

type Row = Record<string, SqlValue>;
export type SightingRow = Omit<Detection, 'has_clip' | 'has_snapshot'> & {
	has_snapshot: number;
	has_clip: number;
};
export const deletedSightingIds = new Set<string>();
fs.mkdirSync(DATA_DIR, { recursive: true });

// ─────────────────────────────────────────────
// sql.js helpers — thin wrapper matching better-sqlite3's API shape
// ─────────────────────────────────────────────
const DB_PATH = path.join(DATA_DIR, 'birdie.db');
let db: Database;

let pending: NodeJS.Timeout | undefined;
let dirty = false;
export function flush() {
	clearTimeout(pending);
	pending = undefined;
	if (!dirty) return;
	const tmp = DB_PATH + '.tmp';
	fs.writeFileSync(tmp, db.export(), { mode: 0o600 });
	fs.renameSync(tmp, DB_PATH);
	dirty = false;
}
function scheduleSave() {
	dirty = true;
	if (pending) return;
	pending = setTimeout(() => {
		try {
			flush();
		} catch (err) {
			log('database.save', 'error', err);
			scheduleSave();
		}
	}, 500);
}
// Returns array of plain row objects
export function dbAll<T = Row>(sql: string, params: SqlValue[] = []): T[] {
	const results = db.exec(sql, params);
	if (!results.length) return [];
	const { columns, values } = results[0];
	return values.map(row => Object.fromEntries(columns.map((col, i) => [col, row[i]])) as T);
}

// Returns a single plain row object or null
export function dbGet<T = Row>(sql: string, params: SqlValue[] = []): T | null {
	const rows = dbAll<T>(sql, params);
	return rows.length ? rows[0] : null;
}

// Executes a mutation and schedules a disk save
export function dbRun(sql: string, params: SqlValue[] = []): void {
	db.run(sql, params);
	scheduleSave();
}

// Wraps multiple mutations in a transaction (single save at end)
export function dbTransaction(fn: () => void) {
	db.run('BEGIN');
	try {
		fn();
		db.run('COMMIT');
		scheduleSave();
	} catch (err) {
		db.run('ROLLBACK');
		throw err;
	}
}
function migrateLegacyData() {
	const legacyPath = path.join(DATA_DIR, 'birdie.json');
	if (!fs.existsSync(legacyPath)) return;
	// Only migrate if sightings table is empty
	const count = dbGet<{ c: number }>('SELECT COUNT(*) AS c FROM sightings')?.c ?? 0;
	if (count > 0) return;

	try {
		const legacy = JSON.parse(fs.readFileSync(legacyPath, 'utf8'));

		if (Array.isArray(legacy.sightings) && legacy.sightings.length > 0) {
			dbTransaction(() => {
				for (const r of legacy.sightings) {
					if (deletedSightingIds.has(String(r.id))) continue;
					try {
						dbRun(
							`
              INSERT OR IGNORE INTO sightings
                (id, species, camera, start_time, end_time, score, has_snapshot, has_clip)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `,
							[
								r.id,
								r.species || 'Bird',
								r.camera || '',
								Math.floor(r.start_time || 0),
								r.end_time ? Math.floor(r.end_time) : null,
								Number(r.score) || 0,
								r.has_snapshot ? 1 : 0,
								r.has_clip ? 1 : 0,
							]
						);
					} catch (err) {
						log('legacy.invalid_row', 'warn', err);
					}
				}
			});
			log('legacy.imported');
		}

		if (legacy.speciesCache && typeof legacy.speciesCache === 'object') {
			dbTransaction(() => {
				for (const [sp, info] of Object.entries(legacy.speciesCache)) {
					try {
						dbRun('INSERT OR IGNORE INTO species_cache (species, info) VALUES (?, ?)', [
							sp,
							JSON.stringify(info),
						]);
					} catch (err) {
						log('legacy.invalid_row', 'warn', err);
					}
				}
			});
		}
	} catch (err) {
		log('[migrate] Data migration error:', 'error', err);
	}
}
export function normalizeSighting(r: SightingRow): Detection {
	return {
		...r,
		has_snapshot: !!r.has_snapshot,
		has_clip: !!r.has_clip,
		source: r.source || 'video',
	};
}

export function upsertSighting(row: Detection) {
	if (deletedSightingIds.has(String(row.id))) return; // skip re-insertion of deleted sightings
	dbRun(
		`
    INSERT INTO sightings (id, species, camera, start_time, end_time, score, has_snapshot, has_clip, temp, humidity, source, scientific_name, clip_name, bird_image_url, birdnet_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      species         = excluded.species,
      end_time        = COALESCE(excluded.end_time, sightings.end_time),
      score           = MAX(sightings.score, excluded.score),
      has_snapshot    = MAX(sightings.has_snapshot, excluded.has_snapshot),
      has_clip        = MAX(sightings.has_clip, excluded.has_clip),
      temp            = COALESCE(sightings.temp, excluded.temp),
      humidity        = COALESCE(sightings.humidity, excluded.humidity),
      scientific_name = COALESCE(sightings.scientific_name, excluded.scientific_name),
      clip_name       = COALESCE(sightings.clip_name, excluded.clip_name),
      bird_image_url  = COALESCE(sightings.bird_image_url, excluded.bird_image_url),
      birdnet_id      = COALESCE(sightings.birdnet_id, excluded.birdnet_id)
  `,
		[
			String(row.id),
			row.species || 'Bird',
			row.camera || '',
			Math.floor(row.start_time || 0),
			row.end_time ? Math.floor(row.end_time) : null,
			Number(row.score) || 0,
			row.has_snapshot ? 1 : 0,
			row.has_clip ? 1 : 0,
			row.temp ?? null,
			row.humidity ?? null,
			row.source || 'video',
			row.scientific_name ?? null,
			row.clip_name ?? null,
			row.bird_image_url ?? null,
			row.birdnet_id ?? null,
		]
	);
}

export async function openDatabase() {
	// Init sql.js and load (or create) the DB file
	const SQL = await initSqlJs();
	const fileBuffer = fs.existsSync(DB_PATH) ? fs.readFileSync(DB_PATH) : null;
	db = fileBuffer ? new SQL.Database(fileBuffer) : new SQL.Database();

	// Schema
	db.run(`
    CREATE TABLE IF NOT EXISTS sightings (
      id           TEXT    PRIMARY KEY,
      species      TEXT    NOT NULL DEFAULT 'Bird',
      camera       TEXT    NOT NULL DEFAULT '',
      start_time   INTEGER NOT NULL,
      end_time     INTEGER,
      score        REAL    NOT NULL DEFAULT 0,
      has_snapshot BOOLEAN NOT NULL DEFAULT FALSE,
      has_clip     BOOLEAN NOT NULL DEFAULT FALSE,
      temp         REAL,
      humidity     REAL,
      created_at   INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_sight_start   ON sightings(start_time DESC);
    CREATE INDEX IF NOT EXISTS idx_sight_species ON sightings(species);
    CREATE INDEX IF NOT EXISTS idx_sight_score   ON sightings(score);

    CREATE TABLE IF NOT EXISTS species_cache (
      species    TEXT PRIMARY KEY,
      info       TEXT NOT NULL DEFAULT '{}',
      updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS species_descriptions (
      species TEXT NOT NULL,
      language TEXT NOT NULL,
      info TEXT NOT NULL,
      PRIMARY KEY (species, language)
    );

    CREATE TABLE IF NOT EXISTS species_exclusions (
      species       TEXT PRIMARY KEY,
      exclude_video INTEGER NOT NULL DEFAULT 1,
      exclude_audio INTEGER NOT NULL DEFAULT 1,
      created_at    INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS deleted_sightings (
      id         TEXT PRIMARY KEY,
      deleted_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );
  `);
	if (!fileBuffer) scheduleSave(); // persist the new empty DB

	// Column migrations for existing databases
	const existingCols = dbAll('PRAGMA table_info(sightings)').map(c => c.name);
	if (!existingCols.includes('temp')) dbRun('ALTER TABLE sightings ADD COLUMN temp           REAL');
	if (!existingCols.includes('humidity'))
		dbRun('ALTER TABLE sightings ADD COLUMN humidity       REAL');
	if (!existingCols.includes('source'))
		dbRun("ALTER TABLE sightings ADD COLUMN source         TEXT NOT NULL DEFAULT 'video'");
	if (!existingCols.includes('scientific_name'))
		dbRun('ALTER TABLE sightings ADD COLUMN scientific_name TEXT');
	if (!existingCols.includes('clip_name'))
		dbRun('ALTER TABLE sightings ADD COLUMN clip_name      TEXT');
	if (!existingCols.includes('bird_image_url'))
		dbRun('ALTER TABLE sightings ADD COLUMN bird_image_url TEXT');
	if (!existingCols.includes('birdnet_id'))
		dbRun('ALTER TABLE sightings ADD COLUMN birdnet_id     INTEGER');

	// Data fix: birdnet_ rows that got DEFAULT source='video' before the source column existed
	dbRun(
		"UPDATE sightings SET source = 'audio', camera = 'audio' WHERE id LIKE 'birdnet_%' AND source != 'audio'"
	);

	const cacheColNames = dbAll('PRAGMA table_info(species_cache)').map(c => c.name);
	if (!cacheColNames.includes('photo_url'))
		dbRun('ALTER TABLE species_cache ADD COLUMN photo_url TEXT');

	// Populate in-memory deleted IDs set from DB (survives server restarts)
	dbAll('SELECT id FROM deleted_sightings').forEach(r => deletedSightingIds.add(String(r.id)));
	// Migrate legacy birdie.json data on first run
	migrateLegacyData();
}
