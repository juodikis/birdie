import type { Detection } from '../types';
import { dbAll } from './index';
// In-memory exclusion map: { [species]: { video: boolean, audio: boolean } }
let exclusionMap: Record<string, { video: boolean; audio: boolean }> = Object.create(null);

export function loadExclusions() {
	exclusionMap = Object.create(null);
	dbAll('SELECT species, exclude_video, exclude_audio FROM species_exclusions').forEach(r => {
		exclusionMap[String(r.species)] = {
			video: Boolean(r.exclude_video),
			audio: Boolean(r.exclude_audio),
		};
	});
}

export function isExcluded(s: Pick<Detection, 'species' | 'source'>) {
	const ex = exclusionMap[s.species];
	if (!ex) return false;
	return s.source === 'audio' ? ex.audio : ex.video;
}

// Build SQL AND clause for exclusion filtering
export function buildExclusionSql() {
	const parts = [],
		params = [];
	for (const [sp, ex] of Object.entries(exclusionMap)) {
		if (ex.video && ex.audio) {
			parts.push('species != ?');
			params.push(sp);
		} else if (ex.video) {
			parts.push("NOT (species = ? AND (source IS NULL OR source != 'audio'))");
			params.push(sp);
		} else if (ex.audio) {
			parts.push("NOT (species = ? AND source = 'audio')");
			params.push(sp);
		}
	}
	return { sql: parts.length ? ' AND ' + parts.join(' AND ') : '', params };
}
