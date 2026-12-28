import fetch from '../fetch';
import { config } from '../config';
export async function fetchWeather() {
	const { haUrl, haToken, tempEntity, humEntity } = config;

	if (!haUrl || !haToken) return null;

	const headers = { Authorization: `Bearer ${haToken}`, 'Content-Type': 'application/json' };

	async function getState(entity: string | undefined) {
		if (!entity) return null;
		try {
			const r = await fetch(`${haUrl}/api/states/${entity}`, { headers });
			if (!r.ok) return null;
			const d = await r.json();
			return {
				state: d.state,
				unit: d.attributes?.unit_of_measurement ?? '',
				name: d.attributes?.friendly_name ?? entity,
			};
		} catch {
			return null;
		}
	}

	const [temp, humidity] = await Promise.all([getState(tempEntity), getState(humEntity)]);
	return { temp, humidity };
}
