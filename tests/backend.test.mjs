import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
	rowFromBirdNetApi,
	rowFromBirdNetDetection,
	rowFromEvent,
} from '../build/services/detections.js';
import { server, json, stub } from './support.mjs';

test('BirdNET HTTP and MQTT produce the same event key and clip window', () => {
	const date = '2026-03-16',
		time = '12:34:56';
	const fromHttp = rowFromBirdNetApi({
		date,
		time,
		commonName: 'Robin',
		scientificName: 'Erithacus rubecula',
		confidence: 0.92,
		id: 14,
	});
	const fromMqtt = rowFromBirdNetDetection({
		Date: date,
		Time: time,
		CommonName: 'Robin',
		ScientificName: 'Erithacus rubecula',
		Confidence: 0.92,
		detectionId: 14,
	});
	assert.deepEqual(fromHttp, fromMqtt);
	assert.equal(fromHttp.end_time - fromHttp.start_time, 15);
	assert.equal(fromHttp.has_clip, true);
	assert.equal(rowFromEvent({ id: '1', start_time: 1, sub_label: 'unknown' }).species, 'Bird');
});
test('invalid configuration fails at startup without printing credentials', () => {
	const marker = randomUUID();
	for (const [key, value] of Object.entries({
		PORT: '0',
		MIN_CONFIDENCE: '101',
		FRIGATE_HOST: 'https://' + marker + '@example.invalid',
		MQTT_HOST: 'file:///tmp',
	})) {
		const result = spawnSync(process.execPath, ['build/server.js'], {
			env: { PATH: process.env.PATH, [key]: value },
			encoding: 'utf8',
			timeout: 3000,
		});
		assert.equal(result.status, 1);
		assert.match(result.stderr, new RegExp('Invalid ' + key));
		assert.ok(!result.stderr.includes(marker));
	}
});
test('zero threshold and exclusions are applied before pagination, including species summaries', async t => {
	const password = randomUUID();
	const sightings = ['Robin', 'Finch'].map((species, i) => ({
		id: String(i),
		start_time: 12345678 - i,
		score: 0.1,
		species,
	}));
	const app = await server(t, { MIN_CONFIDENCE: '0', ADMIN_PASS: password }, { sightings });
	const headers = { 'x-admin-pass': password };
	assert.equal(
		(
			await app.request(
				'/api/admin/exclusions',
				json('POST', { species: 'Robin', video: true, audio: false }, headers)
			)
		).status,
		200
	);
	for (const path of ['/api/events?days=0&limit=1', '/api/birds?days=0']) {
		const rows = await (await app.request(path)).json();
		assert.deepEqual(
			rows.map(x => x.species),
			['Finch']
		);
	}
});
test('SIGTERM flushes immediately, and old data never resurrects a deleted entry', async t => {
	const password = randomUUID();
	const app = await server(
		t,
		{ ADMIN_PASS: password },
		{ sightings: [{ id: 'one', start_time: 12345, score: 1, species: 'Robin' }] }
	);
	assert.equal((await app.request('/api/events/one', json('DELETE', { password }))).status, 200);
	await app.stop();
	const db = await readFile(join(app.dir, 'birdie.db'));
	assert.equal(db.subarray(0, 15).toString(), 'SQLite format 3');
	await app.start();
	assert.deepEqual(await (await app.request('/api/events?days=0')).json(), []);
	assert.deepEqual(await (await app.request('/health')).json(), { ok: true });
});
test('weather service uses configured sensors and omits the upstream credential', async t => {
	const secret = randomUUID();
	const host = await stub(t, (req, res) => {
		if (req.headers.authorization !== 'Bearer ' + secret) {
			res.writeHead(401).end();
			return;
		}
		res.end(
			JSON.stringify({ state: '13', attributes: { unit_of_measurement: '°C' }, other: secret })
		);
	});
	const app = await server(t, { HA_URL: host, HA_TOKEN: secret, HA_TEMP_SENSOR: 'sensor.garden' });
	const data = await (await app.request('/api/weather')).json();
	assert.equal(data.temp.state, '13');
	assert.equal(data.humidity, null);
	assert.ok(!JSON.stringify(data).includes(secret));
});
