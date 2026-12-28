import { allowedOrigin, viewerStatus } from './security';
import { config } from './config';
import { log } from './log';
import { WebSocketServer } from 'ws';
import type { Server } from 'node:http';
import { dbAll, normalizeSighting, type SightingRow } from './database';
import { buildExclusionSql } from './database/exclusions';
import { frigateBase } from './services/frigate';
let wss: WebSocketServer;
export function broadcast(msg: unknown) {
	const str = JSON.stringify(msg);
	wss.clients.forEach(c => {
		if (c.readyState === 1)
			try {
				c.send(str);
			} catch {
				/* already closed */
			}
	});
}

export function attachSocket(server: Server) {
	wss = new WebSocketServer({
		server,
		path: '/ws',
		maxPayload: 16384,
		verifyClient: ({ req }, done) => {
			if (!allowedOrigin(req)) return done(false, 403);
			const status = viewerStatus(req);
			done(status === 200, status);
		},
	});
	wss.on('connection', ws => {
		ws.on('error', () => log('websocket.error', 'warn'));
		const cfg = config;
		const exclusions = buildExclusionSql();
		const recent = dbAll<SightingRow>(
			'SELECT * FROM sightings WHERE score >= ?' +
				exclusions.sql +
				' ORDER BY start_time DESC LIMIT 50',
			[config.minConfidence / 100, ...exclusions.params]
		).map(normalizeSighting);
		ws.send(
			JSON.stringify({
				type: 'hello',
				hasFrigate: !!frigateBase(),
				camera: cfg.camera,
				minConf: cfg.minConfidence,
				recentSightings: recent,
			})
		);
	});

	return () => {
		for (const socket of wss.clients) socket.terminate();
		wss.close();
	};
}
