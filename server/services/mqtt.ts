import { config } from '../config';
import { log } from '../log';
import mqtt, { type IClientOptions, type MqttClient } from 'mqtt';
import type { Config } from '../config';
import { broadcast } from '../socket';
import { dbGet, upsertSighting, deletedSightingIds } from '../database';
import { isExcluded } from '../database/exclusions';
import { rowFromEvent, rowFromBirdNetDetection } from './detections';
import { fetchWeather } from './weather';
export function closeMqtt() {
	video?.end(true);
	audio?.end(true);
}
let video: MqttClient | undefined;

export function connectMqtt(cfg: Config) {
	const host = cfg.mqttHost;
	if (!host) return;

	const opts: IClientOptions = { reconnectPeriod: 5000 };
	if (cfg.mqttUser) opts.username = cfg.mqttUser;
	if (cfg.mqttPass) opts.password = cfg.mqttPass;

	log(`[mqtt] Connecting…`);
	const mqttClient = (video = mqtt.connect(host, opts));

	mqttClient.on('connect', () => {
		const topic = `${cfg.mqttPrefix || 'frigate'}/events`;
		mqttClient.subscribe(topic, err => {
			if (err) log('[mqtt] Subscribe error:', 'error', err);
			else log(`[mqtt] Subscribed`);
		});
		broadcast({ type: 'mqtt_status', status: 'connected' });
	});

	mqttClient.on('error', err => log('[mqtt] Error:', 'error', err));

	mqttClient.on('message', (_topic, payload) => {
		(async () => {
			try {
				const msg = JSON.parse(payload.toString());
				const after = msg.after || {};
				if (after.label !== 'bird' || !after.id) return;
				if (cfg.camera && after.camera !== cfg.camera) return;

				const row = rowFromEvent(after);
				if (deletedSightingIds.has(row.id)) return;
				const isNew = !dbGet('SELECT id FROM sightings WHERE id = ? LIMIT 1', [row.id]);

				if (isNew) {
					const w = await fetchWeather();
					if (w?.temp) row.temp = parseFloat(w.temp.state);
					if (w?.humidity) row.humidity = parseFloat(w.humidity.state);
				}

				if (deletedSightingIds.has(row.id)) return;
				upsertSighting(row);

				if (msg.type === 'new' || msg.type === 'end' || isNew) {
					if (row.score >= config.minConfidence / 100 && !isExcluded(row)) {
						broadcast({ type: 'new_sightings', sightings: [row] });
					}
					if (msg.type === 'new') {
						log('mqtt.video');
					}
				}
			} catch (err) {
				log('[mqtt] Parse error:', 'error', err);
			}
		})();
	});
}

// ─────────────────────────────────────────────
// BirdNET-Go MQTT listener
// ─────────────────────────────────────────────
let audio: MqttClient | undefined;

export function connectBirdNetMqtt() {
	const cfg = config;
	const host = cfg.birdnetMqttHost;
	if (!host) return;

	const opts: IClientOptions = { reconnectPeriod: 5000, clientId: 'birdie-birdnet' };
	if (cfg.birdnetMqttUser) opts.username = cfg.birdnetMqttUser;
	if (cfg.birdnetMqttPass) opts.password = cfg.birdnetMqttPass;

	log('birdnet.connecting');
	const birdnetClient = (audio = mqtt.connect(host, opts));

	birdnetClient.on('connect', () => {
		// BirdNET-Go publishes to the exact configured topic (no /detections suffix)
		const topic = cfg.birdnetTopic;
		birdnetClient.subscribe(topic, err => {
			if (err) log('[birdnet] Subscribe error:', 'error', err);
			else log('birdnet.subscribed');
		});
	});

	birdnetClient.on('error', err => log('[birdnet] Error:', 'error', err));

	birdnetClient.on('message', (_topic, payload) => {
		(async () => {
			try {
				const msg = JSON.parse(payload.toString());

				// Skip messages without a bird name (PascalCase field from BirdNET-Go)
				if (!msg.CommonName) return;

				const row = rowFromBirdNetDetection(msg);

				const minScore = config.minConfidence / 100;
				if (row.score < minScore) return;

				if (deletedSightingIds.has(row.id)) return;
				const isNew = !dbGet('SELECT id FROM sightings WHERE id = ? LIMIT 1', [row.id]);

				if (isNew) {
					const w = await fetchWeather();
					if (w?.temp) row.temp = parseFloat(w.temp.state);
					if (w?.humidity) row.humidity = parseFloat(w.humidity.state);
				}

				if (deletedSightingIds.has(row.id)) return;
				upsertSighting(row);

				if (isNew) {
					if (row.score >= config.minConfidence / 100 && !isExcluded(row)) {
						broadcast({ type: 'new_sightings', sightings: [row] });
					}
					log('mqtt.audio');
				}
			} catch (err) {
				log('[birdnet] Parse error:', 'error', err);
			}
		})();
	});
}
