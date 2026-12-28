import path from 'node:path';

function integer(key: string, fallback: number, min: number, max: number) {
	const value = process.env[key];
	if (!value) return fallback;
	if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max)
		throw new Error('Invalid ' + key);
	return Number(value);
}
function endpoint(key: string, protocols = ['https:', 'http:']) {
	const value = process.env[key];
	if (!value) return '';
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		throw new Error('Invalid ' + key);
	}
	if (
		!protocols.includes(url.protocol) ||
		!url.hostname ||
		url.username ||
		url.password ||
		url.search ||
		url.hash
	)
		throw new Error('Invalid ' + key);
	return value.replace(/\/$/, '');
}
const env = process.env;
const mqttProtocols = ['mqtt:', 'mqtts:', 'ws:', 'wss:'];
export const HOST = env.HOST || '127.0.0.1';
if (!['127.0.0.1', '0.0.0.0', '::1', '::'].includes(HOST)) throw new Error('Invalid HOST');
if (env.FRIGATE_CAMERA && !/^[a-zA-Z0-9_-]{1,128}$/.test(env.FRIGATE_CAMERA))
	throw new Error('Invalid FRIGATE_CAMERA');
if (env.VIEWER_PASS && (env.VIEWER_PASS.length < 16 || env.VIEWER_PASS === env.ADMIN_PASS))
	throw new Error('Invalid VIEWER_PASS');
export const PORT = integer('PORT', 3000, 1, 65535);
export const DATA_DIR = path.resolve(env.DATA_DIR || 'data');
export const WIKI_UA = `Birdie/1.0 (bird-watching dashboard${env.CONTACT_EMAIL ? '; contact ' + env.CONTACT_EMAIL : ''})`;
export const config = Object.freeze({
	frigateHost: endpoint('FRIGATE_HOST'),
	camera: env.FRIGATE_CAMERA || '',
	token: env.FRIGATE_TOKEN || '',
	minConfidence: integer('MIN_CONFIDENCE', 50, 0, 100),
	ollamaHost: endpoint('OLLAMA_HOST') || 'http://127.0.0.1:11434',
	ollamaModel: env.OLLAMA_MODEL || 'gemma3:4b',
	mqttHost: endpoint('MQTT_HOST', mqttProtocols),
	mqttUser: env.MQTT_USER || '',
	mqttPass: env.MQTT_PASS || '',
	mqttPrefix: env.MQTT_TOPIC_PREFIX || 'frigate',
	birdnetHost: endpoint('BIRDNET_HOST'),
	birdnetMqttHost: endpoint('BIRDNET_MQTT_HOST', mqttProtocols),
	birdnetMqttUser: env.BIRDNET_MQTT_USER || '',
	birdnetMqttPass: env.BIRDNET_MQTT_PASS || '',
	birdnetTopic: env.BIRDNET_MQTT_TOPIC || 'birdnet',
	haUrl: endpoint('HA_URL'),
	haToken: env.HA_TOKEN,
	tempEntity: env.HA_TEMP_SENSOR,
	humEntity: env.HA_HUMIDITY_SENSOR,
	adminPass: env.ADMIN_PASS,
	viewerPass: env.VIEWER_PASS,
});
export type Config = typeof config;
