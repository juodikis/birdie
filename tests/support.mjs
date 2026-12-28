import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

export async function server(t, env = {}, seed) {
	const dir = await mkdtemp(join(tmpdir(), 'birdie-'));
	if (seed) await writeFile(join(dir, 'birdie.json'), JSON.stringify(seed));
	const socket = createServer();
	socket.listen(0, '127.0.0.1');
	await once(socket, 'listening');
	const port = socket.address().port;
	await new Promise(resolve => socket.close(resolve));
	const base = 'http://127.0.0.1:' + port;
	let child,
		logs = '';
	async function stop() {
		if (!child || child.exitCode !== null || child.signalCode) return;
		const exit = once(child, 'exit');
		child.kill('SIGTERM');
		const timer = setTimeout(() => child.kill('SIGKILL'), 6000);
		try {
			await exit;
		} finally {
			clearTimeout(timer);
		}
	}
	async function start() {
		child = spawn(process.execPath, ['build/server.js'], {
			env: { PATH: process.env.PATH, TZ: 'UTC', DATA_DIR: dir, PORT: String(port), ...env },
		});
		child.stdout.on('data', s => (logs += s));
		child.stderr.on('data', s => (logs += s));
		for (let n = 0; n < 200 && child.exitCode === null; n++) {
			try {
				if ((await fetch(base + '/health')).ok) return;
			} catch {}
			await sleep(40);
		}
		throw Error('Test server failed to start');
	}
	t.after(async () => {
		await stop();
		await rm(dir, { recursive: true, force: true });
	});
	await start();
	return {
		base,
		dir,
		stop,
		start,
		logs: () => logs,
		request: (path, opts) => fetch(base + path, opts),
	};
}
export function json(method, body, headers = {}) {
	return {
		method,
		headers: { 'content-type': 'application/json', ...headers },
		body: JSON.stringify(body),
	};
}
export async function stub(t, handler) {
	const s = createServer(handler);
	s.listen(0, '127.0.0.1');
	await once(s, 'listening');
	t.after(() => {
		s.closeAllConnections();
		s.close();
	});
	return 'http://127.0.0.1:' + s.address().port;
}
