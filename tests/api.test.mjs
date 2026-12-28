import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import WebSocket from 'ws';
import { server, json, stub } from './support.mjs';

const now = Math.floor(Date.now() / 1000);
const seed = {
	sightings: ['Robin', 'Finch', 'Bird', 'Sparrow'].map((species, i) => ({
		species,
		id: String(i),
		start_time: now - i,
		score: i === 3 ? 0.1 : 0.9,
		has_clip: true,
	})),
};

test('configuration omits credentials and management is disabled by default', async t => {
	const secret = randomUUID();
	const app = await server(t, {
		FRIGATE_TOKEN: secret,
		HA_TOKEN: secret,
		MQTT_PASS: secret,
		MIN_CONFIDENCE: '65',
	});
	assert.deepEqual(await (await app.request('/api/config')).json(), {
		camera: '',
		minConfidence: 65,
	});
	assert.equal((await app.request('/api/admin/events')).status, 503);
	assert.equal((await app.request('/api/events/1', json('DELETE', {}))).status, 503);
	assert.equal((await app.request('/api/weather')).status, 503);
	assert.ok(!app.logs().includes(secret));
});
test('legacy import, confidence, paging, stats and WebSocket greeting', async t => {
	const app = await server(t, { MIN_CONFIDENCE: '50' }, seed);
	const rows = await (await app.request('/api/events')).json();
	assert.deepEqual(
		rows.map(x => x.species),
		['Robin', 'Finch', 'Bird']
	);
	assert.equal(rows[0].has_clip, true);
	assert.equal(rows[1].source, 'video');
	assert.deepEqual(
		await (await app.request('/api/events?limit=1&offset=1')).json(),
		rows.slice(1, 2)
	);
	assert.equal((await (await app.request('/api/stats')).json()).total, 2);
	assert.equal((await (await app.request('/api/stats?includeBird=1')).json()).total, 3);
	const ws = new WebSocket(app.base.replace('http:', 'ws:') + '/ws');
	t.after(() => ws.terminate());
	const [body] = await once(ws, 'message', { signal: AbortSignal.timeout(4000) });
	const greeting = JSON.parse(body);
	assert.equal(greeting.type, 'hello');
	assert.equal(greeting.minConf, 50);
	assert.equal(greeting.recentSightings[0].species, 'Robin');
	ws.close();
});
test('admin exclusions, individual and batch deletion', async t => {
	const password = randomUUID();
	const app = await server(t, { ADMIN_PASS: password }, seed);
	const headers = { 'x-admin-pass': password };
	assert.equal((await app.request('/api/admin/events')).status, 401);
	assert.equal((await app.request('/api/events/1', json('DELETE', {}))).status, 401);
	assert.equal(
		(
			await app.request(
				'/api/admin/exclusions',
				json('POST', { species: 'Robin', video: true, audio: false }, headers)
			)
		).status,
		200
	);
	assert.equal((await (await app.request('/api/events')).json()).length, 2);
	assert.equal((await (await app.request('/api/admin/events', { headers })).json()).length, 4);
	assert.equal(
		(await app.request('/api/admin/exclusions/Robin', { method: 'DELETE', headers })).status,
		200
	);
	assert.equal((await app.request('/api/events/1', json('DELETE', { password }))).status, 200);
	assert.equal((await app.request('/api/events/1', json('DELETE', { password }))).status, 404);
	assert.equal(
		(await app.request('/api/events', json('DELETE', { password, ids: ['0', '2'] }))).status,
		200
	);
	assert.deepEqual(await (await app.request('/api/events')).json(), []);
});
test('Frigate sync imports one event, honours tombstones and forwards the configured token', async t => {
	const password = randomUUID();
	let count = 0;
	const host = await stub(t, (req, res) => {
		if (req.headers.authorization !== 'Bearer ' + password) {
			res.writeHead(401).end();
			return;
		}
		count++;
		res.setHeader('content-type', 'application/json');
		res.end(
			JSON.stringify([
				{
					id: 'video1',
					sub_label: ['Robin', 0.95],
					top_score: 0.9,
					start_time: now,
					camera: 'garden',
				},
			])
		);
	});
	const app = await server(t, {
		ADMIN_PASS: password,
		FRIGATE_HOST: host,
		FRIGATE_CAMERA: 'garden',
		FRIGATE_TOKEN: password,
	});
	async function sync() {
		const prev = count;
		assert.equal(
			(
				await app.request('/api/frigate/sync', {
					method: 'POST',
					headers: { 'x-admin-pass': password },
				})
			).status,
			200
		);
		for (let i = 0; i < 60 && count === prev; i++) await sleep(30);
		assert.ok(count > prev);
		await sleep(60);
		return (await app.request('/api/events')).json();
	}
	assert.equal((await sync())[0].species, 'Robin');
	assert.equal((await sync()).length, 1);
	assert.equal((await app.request('/api/events/video1', json('DELETE', { password }))).status, 200);
	assert.deepEqual(await sync(), []);
	assert.ok(!app.logs().includes(password));
});
