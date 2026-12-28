import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { config } from './config';

export const headers = helmet({
	strictTransportSecurity: false,
	contentSecurityPolicy: {
		directives: {
			upgradeInsecureRequests: null,
			frameAncestors: ["'none'"],
			imgSrc: ["'self'", 'data:', 'https:'],
			connectSrc: ["'self'", 'ws:', 'wss:'],
		},
	},
});
function matches(value: unknown, expected: string) {
	if (typeof value !== 'string') return false;
	const a = Buffer.from(value),
		b = Buffer.from(expected);
	return a.length === b.length && timingSafeEqual(a, b);
}

// HTTP and WebSocket upgrades share the same failed sign-in budget.
const failures = new Map<string, { until: number; count: number }>();
export function viewerStatus(req: IncomingMessage) {
	if (!config.viewerPass) return 200;
	const key = req.socket.remoteAddress || '';
	const now = Date.now();
	const entry = failures.get(key);
	const current = entry && now < entry.until ? entry : { until: now + 60000, count: 0 };
	if (current.count >= 15) return 429;
	const expected = 'Basic ' + Buffer.from('birdie:' + config.viewerPass).toString('base64');
	if (matches(req.headers.authorization, expected)) return 200;
	if (req.headers.authorization) {
		if (failures.size >= 10000 && !entry) {
			for (const [k, v] of failures) if (v.until <= now) failures.delete(k);
			if (failures.size >= 10000) return 429;
		}
		current.count++;
		failures.set(key, current);
	}
	return 401;
}
export const viewer: RequestHandler = (req, res, next) => {
	const status = viewerStatus(req);
	if (status === 200) return next();
	if (status === 401) res.set('WWW-Authenticate', 'Basic realm="Birdie", charset="UTF-8"');
	res.sendStatus(status);
};
export function allowedOrigin(req: IncomingMessage) {
	const { origin, host } = req.headers;
	if (origin === undefined) return true;
	try {
		const url = new URL(origin);
		return ['http:', 'https:'].includes(url.protocol) && url.host === host && url.origin === origin;
	} catch {
		return false;
	}
}

// Stay on the socket IP. Never accept caller-supplied forwarding headers.
function limit(max: number, skipSuccessfulRequests = false) {
	return rateLimit({
		windowMs: 60000,
		limit: max,
		standardHeaders: 'draft-8',
		legacyHeaders: false,
		validate: { xForwardedForHeader: false, forwardedHeader: false },
		skipSuccessfulRequests,
	});
}
export const apiLimit = limit(600);
export const speciesLimit = limit(60);
export const syncLimit = limit(5);
const checkAdmin: RequestHandler = (req, res, next) => {
	if (!config.adminPass)
		return res.status(503).json({ ok: false, error: 'Administration disabled' });
	const provided =
		req.get('x-admin-pass') ?? (req.method === 'DELETE' ? req.body?.password : undefined);
	if (!matches(provided, config.adminPass))
		return res.status(401).json({ ok: false, error: 'Neleistina' });
	next();
};
export const adminAuth = [limit(10, true), checkAdmin] as const;

export const pagination: RequestHandler = (req, res, next) => {
	for (const [key, min, max] of [
		['days', 0, 36500],
		['limit', 1, 5000],
		['offset', 0, 2147483647],
	] as const) {
		const value = req.query[key];
		if (
			value !== undefined &&
			(typeof value !== 'string' ||
				!/^\d+$/.test(value) ||
				Number(value) < min ||
				Number(value) > max)
		)
			return res.status(400).json({ ok: false, error: 'Invalid ' + key });
	}
	next();
};
