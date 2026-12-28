import { config } from '../config';
import { Router } from 'express';
import { dbAll, dbGet } from '../database';
import { buildExclusionSql } from '../database/exclusions';
const app = Router();
app.get('/api/stats', (req, res) => {
	const minScore = config.minConfidence / 100;
	const now = Math.floor(Date.now() / 1000);
	const includeBird = req.query.includeBird === '1';
	const birdFilter = includeBird ? '' : " AND species != 'Bird'";
	const excl = buildExclusionSql();

	const today = (
		dbGet(
			`SELECT COUNT(*) AS c FROM sightings WHERE score >= ? AND start_time >= ?${birdFilter}${excl.sql}`,
			[minScore, now - 86400, ...excl.params]
		) || { c: 0 }
	).c;
	const week = (
		dbGet(
			`SELECT COUNT(*) AS c FROM sightings WHERE score >= ? AND start_time >= ?${birdFilter}${excl.sql}`,
			[minScore, now - 604800, ...excl.params]
		) || { c: 0 }
	).c;
	const total = (
		dbGet(`SELECT COUNT(*) AS c FROM sightings WHERE score >= ?${birdFilter}${excl.sql}`, [
			minScore,
			...excl.params,
		]) || {
			c: 0,
		}
	).c;
	const species = (
		dbGet(
			`SELECT COUNT(DISTINCT species) AS c FROM sightings WHERE score >= ?${birdFilter}${excl.sql}`,
			[minScore, ...excl.params]
		) || { c: 0 }
	).c;

	const allRows = dbAll<{ start_time: number; end_time: number | null; species: string }>(
		`SELECT start_time, end_time, species, source FROM sightings WHERE score >= ?${birdFilter}${excl.sql}`,
		[minScore, ...excl.params]
	);

	const dayCounts: Record<string, number> = Object.create(null);
	const hourCounts = new Array(24).fill(0);
	const topMap: Record<string, number> = Object.create(null);
	const topMap24h: Record<string, number> = Object.create(null);
	const topMap7d: Record<string, number> = Object.create(null);
	const topMapMonth: Record<string, number> = Object.create(null);
	// hourlyByDay[dayOfWeek 0-6][hour 0-23]
	const hourlyByDay = Array.from({ length: 7 }, () => new Array(24).fill(0));
	// duration accumulator per species
	const durMap: Record<string, { total: number; count: number }> = Object.create(null);

	const ts24h = now - 86400;
	const ts7d = now - 604800;
	const tsMonth = now - 30 * 86400;

	for (const r of allRows) {
		const d = new Date(r.start_time * 1000);
		const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
		const h = d.getHours();
		const dow = d.getDay();

		dayCounts[day] = (dayCounts[day] || 0) + 1;
		hourCounts[h]++;
		hourlyByDay[dow][h]++;
		topMap[r.species] = (topMap[r.species] || 0) + 1;

		if (r.start_time >= ts24h) topMap24h[r.species] = (topMap24h[r.species] || 0) + 1;
		if (r.start_time >= ts7d) topMap7d[r.species] = (topMap7d[r.species] || 0) + 1;
		if (r.start_time >= tsMonth) topMapMonth[r.species] = (topMapMonth[r.species] || 0) + 1;

		if (r.end_time && r.end_time > r.start_time) {
			const mins = (r.end_time - r.start_time) / 60;
			if (!durMap[r.species]) durMap[r.species] = { total: 0, count: 0 };
			durMap[r.species].total += mins;
			durMap[r.species].count++;
		}
	}

	const bestDay = Math.max(0, ...Object.values(dayCounts));
	let peakHour: number | null = null,
		peakCount = -1;
	hourCounts.forEach((n, h) => {
		if (n > peakCount) {
			peakCount = n;
			peakHour = h;
		}
	});

	function toTopList(map: Record<string, number>, n = 10) {
		return Object.entries(map)
			.map(([sp, count]) => ({ species: sp, count }))
			.sort((a, b) => b.count - a.count)
			.slice(0, n);
	}

	const topSpecies = toTopList(topMap);
	const topSpeciesByPeriod = {
		'24h': toTopList(topMap24h),
		'7d': toTopList(topMap7d),
		month: toTopList(topMapMonth),
		all: topSpecies,
	};

	const avgDuration = Object.entries(durMap)
		.map(([species, { total, count }]) => ({ species, avgMinutes: +(total / count).toFixed(1) }))
		.sort((a, b) => b.avgMinutes - a.avgMinutes)
		.slice(0, 10);

	const daily30 = Array.from({ length: 30 }, (_, i) => {
		const d = new Date();
		d.setDate(d.getDate() - (29 - i));
		const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
		return { date: ds, count: dayCounts[ds] || 0 };
	});

	const daily14 = daily30.slice(16); // last 14 days (backwards compat)

	// Temperature × humidity activity grid
	const TEMP_BIN_EDGES = [0, 5, 10, 15, 20, 25, 30]; // 8 bins: <0, 0-5, ..., 25-30, 30+
	const HUM_BIN_EDGES = [10, 20, 30, 40, 50, 60, 70, 80, 90]; // 10 bins: 0-10, ..., 90-100
	const TEMP_BINS = 8,
		HUM_BINS = 10;
	const thRows = dbAll<{ temp: number; humidity: number }>(
		`SELECT temp, humidity FROM sightings WHERE score >= ? AND temp IS NOT NULL AND humidity IS NOT NULL${birdFilter}${excl.sql}`,
		[minScore, ...excl.params]
	);
	const thGrid = Array.from({ length: TEMP_BINS }, () => new Array(HUM_BINS).fill(0));
	for (const r of thRows) {
		let ti = TEMP_BIN_EDGES.findIndex(e => r.temp < e);
		if (ti === -1) ti = TEMP_BINS - 1;
		let hi = HUM_BIN_EDGES.findIndex(e => r.humidity < e);
		if (hi === -1) hi = HUM_BINS - 1;
		thGrid[ti][hi]++;
	}
	const tempHumidityGrid = {
		grid: thGrid,
		tempLabels: ['<0°', '0–5°', '5–10°', '10–15°', '15–20°', '20–25°', '25–30°', '30°+'],
		humLabels: [
			'0–10',
			'10–20',
			'20–30',
			'30–40',
			'40–50',
			'50–60',
			'60–70',
			'70–80',
			'80–90',
			'90–100',
		],
		total: thRows.length,
	};

	// ── Species Intelligence stats ────────────────────────────────────────────

	// Stats 6, 7, 18 — first-seen per species; derive new-per-month and diversity growth
	const firstSeenRows = dbAll<{ species: string; first_seen: number }>(
		`SELECT species, MIN(start_time) AS first_seen FROM sightings WHERE score >= ?${birdFilter}${excl.sql} GROUP BY species ORDER BY first_seen`,
		[minScore, ...excl.params]
	);
	const firstSeenTimeline = firstSeenRows;

	const monthBuckets: Record<string, number> = Object.create(null);
	for (const row of firstSeenRows) {
		const d = new Date(row.first_seen * 1000);
		const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
		monthBuckets[key] = (monthBuckets[key] || 0) + 1;
	}
	const newSpeciesPerMonth = Object.entries(monthBuckets)
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([month, newSpecies]) => ({ month, newSpecies }));

	let cumulative = 0;
	const diversityGrowth = newSpeciesPerMonth.map(({ month, newSpecies }) => {
		cumulative += newSpecies;
		return { month, cumulative };
	});

	// Stat 11 — species regularity: % of days (since first seen) they appeared
	const regularityRows = dbAll<{ species: string; active_days: number; first_seen: number }>(
		`SELECT species, COUNT(DISTINCT strftime('%Y-%m-%d', start_time, 'unixepoch')) AS active_days, MIN(start_time) AS first_seen
     FROM sightings WHERE score >= ?${birdFilter}${excl.sql} GROUP BY species`,
		[minScore, ...excl.params]
	);
	const nowDay = Math.floor(Date.now() / 86400000);
	const speciesRegularity = regularityRows
		.map(r => {
			const firstDay = Math.floor(r.first_seen / 86400);
			const totalDays = Math.max(1, nowDay - firstDay + 1);
			return {
				species: r.species,
				activeDays: r.active_days,
				totalDays,
				pct: Math.round((r.active_days / totalDays) * 100),
			};
		})
		.sort((a, b) => b.pct - a.pct)
		.slice(0, 10);

	// Stat 12 — species detected by BirdNET audio but never by Frigate video
	const audioOnlyRows = dbAll(
		`SELECT species, COUNT(*) AS audio_count FROM sightings
     WHERE source = 'audio' AND score >= ?${birdFilter}${excl.sql}
       AND species NOT IN (SELECT DISTINCT species FROM sightings WHERE source = 'video' AND score >= ?${birdFilter}${excl.sql})
     GROUP BY species ORDER BY audio_count DESC`,
		[minScore, ...excl.params, minScore, ...excl.params]
	);
	const audioOnlySpecies = { count: audioOnlyRows.length, list: audioOnlyRows };

	res.json({
		today,
		week,
		total,
		species,
		bestDay,
		peakHour,
		topSpecies,
		topSpeciesByPeriod,
		hourly: hourCounts,
		hourlyByDay,
		daily14,
		daily30,
		avgDuration,
		tempHumidityGrid,
		firstSeenTimeline,
		newSpeciesPerMonth,
		speciesRegularity,
		audioOnlySpecies,
		diversityGrowth,
	});
});

export default app;
