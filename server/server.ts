import { headers, viewer, apiLimit, pagination, speciesLimit } from './security';
import express, { type ErrorRequestHandler } from 'express';
import { createServer } from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { config, PORT, HOST } from './config';
import { log } from './log';
import { openDatabase, flush } from './database';
import { loadExclusions } from './database/exclusions';
import { connectMqtt, connectBirdNetMqtt, closeMqtt } from './services/mqtt';
import { pollFrigate, pollBirdNet } from './services/poll';
import { attachSocket } from './socket';
import admin from './routes/admin';
import media from './routes/media';
import sightings from './routes/sightings';
import stats from './routes/stats';
import species from './routes/species';

async function start() {
	await openDatabase();
	flush(); // Verify that the configured data directory is writable before signalling readiness.
	loadExclusions();
	const app = express();
	const http = createServer(app);
	const closeSocket = attachSocket(http);
	const dist = path.resolve(__dirname, '../dist');
	app.disable('x-powered-by');
	app.use(headers);
	app.get('/health', (_req, res) => res.json({ ok: true }));
	app.use(viewer);
	app.use('/api', apiLimit, pagination, (_req, res, next) => {
		res.set('Cache-Control', 'private, no-store');
		next();
	});
	app.use('/api/species', speciesLimit);
	app.use(express.json({ limit: '64kb' }));
	app.use(express.static(dist));
	app.use(sightings, stats, admin, species, media);
	app.get('*', (req, res, next) => {
		if (req.path.startsWith('/api') || req.path.startsWith('/ws') || req.path.includes('.'))
			return next();
		const file = path.join(dist, 'index.html');
		if (fs.existsSync(file)) res.sendFile(file);
		else res.status(503).send('Frontend not built');
	});
	const fail: ErrorRequestHandler = (err, _req, res, next) => {
		if (res.headersSent) return next(err);
		const status = err.status === 413 ? 413 : err.status === 400 ? 400 : 500;
		log('request.failed', 'error', err);
		res
			.status(status)
			.json({ ok: false, error: status === 500 ? 'Service unavailable' : 'Invalid request' });
	};
	app.use(fail);
	const timers: NodeJS.Timeout[] = [];
	connectMqtt(config);
	connectBirdNetMqtt();
	if (config.frigateHost) {
		timers.push(setTimeout(pollFrigate, 2000));
		if (!config.mqttHost) timers.push(setInterval(pollFrigate, 30000));
	}
	if (config.birdnetHost)
		timers.push(setTimeout(pollBirdNet, 3000), setInterval(pollBirdNet, 30000));
	http.listen(PORT, HOST, () => log('server.listening'));
	function stop() {
		timers.forEach(timer => clearTimeout(timer));
		closeMqtt();
		closeSocket();
		http.close(() => {
			try {
				flush();
				log('server.stopped');
				process.exit(0);
			} catch (error) {
				log('database.flush', 'error', error);
				process.exit(1);
			}
		});
		setTimeout(() => http.closeAllConnections(), 3000).unref();
	}
	process.once('SIGINT', stop);
	process.once('SIGTERM', stop);
}
start().catch(error => {
	log('server.start', 'error', error);
	process.exit(1);
});
