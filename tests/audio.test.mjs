import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtemp, writeFile, stat, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';

test(
	'audio provisioning validates settings, protects credentials and preserves existing volumes',
	{ skip: process.platform === 'win32' },
	async t => {
		const dir = await mkdtemp(join(tmpdir(), 'birdie-init-'));
		t.after(() => rm(dir, { recursive: true, force: true }));
		await writeFile(
			join(dir, 'birdnet-go'),
			'#!/bin/sh\nset -eu\ntest -z "${BIRDNET_MQTT_PASS:-}${BIRDNET_RTSP_URL:-}"\n',
			{ mode: 0o700 }
		);
		const user = randomUUID(),
			pass = randomUUID();
		const url = 'rtsp://example.invalid/' + randomUUID() + "'&x";
		const env = {
			PATH: dir + ':' + process.env.PATH,
			BIRDNET_DIR: dir,
			BIRDNET_TEMPLATE: resolve('config/birdnet.yaml.tmpl'),
			BIRDNET_LATITUDE: '12.3',
			BIRDNET_LONGITUDE: '-13.4',
			BIRDNET_RTSP_URL: url,
			BIRDNET_MQTT_USER: user,
			BIRDNET_MQTT_PASS: pass,
		};
		const run = extra =>
			spawnSync('sh', ['config/init-birdnet.sh'], { env: { ...env, ...extra }, encoding: 'utf8' });
		for (const change of [
			{ BIRDNET_MQTT_PASS: '' },
			{ BIRDNET_LATITUDE: '91' },
			{ BIRDNET_RTSP_URL: url + '\n' },
		]) {
			const r = run(change);
			assert.equal(r.status, 1);
			assert.ok(!r.stderr.includes(pass) && !r.stderr.includes(url));
		}
		const file = join(dir, 'config.yaml');
		const result = run({});
		assert.equal(result.status, 0, result.stderr);
		assert.equal((await stat(file)).mode & 0o777, 0o600);
		const contents = await readFile(file, 'utf8');
		assert.ok(contents.includes(url.replace("'", "''")));
		assert.ok(contents.includes(user) && contents.includes(pass));
		assert.ok(!contents.includes('_PLACEHOLDER'));
		assert.equal(run({ BIRDNET_MQTT_PASS: randomUUID() }).status, 0);
		assert.equal(await readFile(file, 'utf8'), contents);
	}
);
