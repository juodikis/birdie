import { config } from '../config';
export const frigateBase = () => config.frigateHost;
export function frigateHdrs(): Record<string, string> {
	return config.token ? { Authorization: 'Bearer ' + config.token } : {};
}
