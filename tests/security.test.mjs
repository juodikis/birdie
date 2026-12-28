import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import WebSocket from 'ws';
import { server, json, stub } from './support.mjs';

test('viewer credentials cover the site, direct media and same-origin WebSocket upgrades', async t => {
	const password = randomUUID();
	const app = await server(t, { VIEWER_PASS: password });
	const authorization = 'Basic ' + Buffer.from('birdie:' + password).toString('base64');
	const headers = { authorization };
	for (const path of [
		'/',
		'/api/config',
		'/api/events/sample/clip.mp4',
		'/api/events/sample/audio',
		'/api/garden',
	]) {
		const r = await app.request(path);
		assert.equal(r.status, 401);
		assert.match(r.headers.get('www-authenticate'), /^Basic /);
	}
	assert.equal((await app.request('/health')).status, 200);
	const r = await app.request('/api/config', { headers });
	assert.equal(r.status, 200);
	assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
	assert.match(r.headers.get('cache-control'), /no-store/);
	assert.ok(!(await r.text()).includes(password));
	const url = app.base.replace('http', 'ws') + '/ws';
	for (const [options, code] of [
		[{}, 401],
		[{ headers, origin: 'https://example.invalid' }, 403],
	]) {
		const socket = new WebSocket(url, options);
		const [err] = await once(socket, 'error');
		assert.match(err.message, new RegExp(String(code)));
	}
	const ws = new WebSocket(url, { headers, origin: app.base });
	t.after(() => ws.terminate());
	const [data] = await once(ws, 'message');
	assert.equal(JSON.parse(data).type, 'hello');
	ws.close();
	assert.ok(!app.logs().includes(password));
});
test('admin throttling applies across management routes and leaves normal reads available', async t => {
	const app = await server(t, { ADMIN_PASS: randomUUID() });
	assert.equal((await app.request('/api/frigate/sync', { method: 'POST' })).status, 401);
	for (let i = 1; i < 10; i++) assert.equal((await app.request('/api/admin/events')).status, 401);
	assert.equal((await app.request('/api/events', json('DELETE', {}))).status, 429);
	assert.equal((await app.request('/api/events')).status, 200);
});
test('bad paging, exclusion flags and invalid batch IDs fail before any mutation', async t => {
	const password = randomUUID();
	const app = await server(t, { ADMIN_PASS: password });
	for (const query of ['limit=-1', 'days=x', 'limit=0', 'offset=1.5', 'days=1&days=2'])
		assert.equal((await app.request('/api/events?' + query)).status, 400);
	assert.equal(
		(await app.request('/api/events', json('DELETE', { password, ids: [null] }))).status,
		400
	);
	assert.equal(
		(
			await app.request(
				'/api/admin/exclusions',
				json(
					'POST',
					{ species: 'Finch', video: 'false', audio: true },
					{ 'x-admin-pass': password }
				)
			)
		).status,
		400
	);
});
test('media is limited to the configured camera and its recorded sightings', async t => {
	const requests = [];
	const host = await stub(t, (req, res) => {
		requests.push(req.url);
		if (req.headers.range) {
			res.writeHead(206, { 'Content-Range': 'bytes 0-1/4' });
			res.end('mp');
		} else res.end('image');
	});
	const sightings = ['garden', 'other'].map((camera, i) => ({
		camera,
		id: 'event' + i,
		score: 1,
		species: 'Robin',
		start_time: 1,
	}));
	const app = await server(t, { FRIGATE_HOST: host, FRIGATE_CAMERA: 'garden' }, { sightings });
	for (const path of [
		'/api/other',
		'/api/camera/other/latest.jpg',
		'/api/events/unknown/clip.mp4',
		'/api/events/event1/snapshot.jpg',
	])
		assert.equal((await app.request(path)).status, 404);
	assert.equal(requests.length, 0);
	for (const path of [
		'/api/garden/latest.jpg',
		'/api/camera/garden/latest.jpg',
		'/api/events/event0/snapshot.jpg',
	]) {
		const r = await app.request(path);
		assert.equal(r.headers.get('content-type'), 'image/jpeg');
		assert.equal(await r.text(), 'image');
	}
	const r = await app.request('/api/events/event0/clip.mp4', { headers: { range: 'bytes=0-1' } });
	assert.equal(r.status, 206);
	assert.equal(r.headers.get('content-range'), 'bytes 0-1/4');
	assert.equal(await r.text(), 'mp');
});
