// Run inside the disposable Compose project in CI.
import assert from 'node:assert/strict';
import mqtt from 'mqtt';

function check(credentials) {
	return new Promise((resolve, reject) => {
		const client = mqtt.connect('mqtt://mosquitto:1883', {
			...credentials,
			reconnectPeriod: 0,
			connectTimeout: 5000,
		});
		client.on('connect', () => {
			client.end(true);
			resolve(0);
		});
		client.on('error', err => {
			client.end(true);
			if ([4, 5].includes(err.code)) resolve(err.code);
			else reject(err);
		});
	});
}
const { BIRDNET_MQTT_USER: username, BIRDNET_MQTT_PASS: password } = process.env;
assert.equal(await check({ username, password }), 0);
assert.notEqual(await check({}), 0);
