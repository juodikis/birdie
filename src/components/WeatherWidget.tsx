import { useI18n } from '../lib/i18n';
import { useState, useEffect } from 'react';
import { api } from '../lib/api';
import { FaThermometerHalf } from 'react-icons/fa';
import { FaDroplet } from 'react-icons/fa6';

type WeatherData = {
	ok: boolean;
	temp: { state: string; unit: string } | null;
	humidity: { state: string; unit: string } | null;
};

export default function WeatherWidget() {
	const { t } = useI18n();
	const [weather, setWeather] = useState<WeatherData | null>(null);
	const [error, setError] = useState(false);

	useEffect(() => {
		const load = () =>
			api
				.weather()
				.then(d => {
					setWeather(d);
					setError(!d.ok);
				})
				.catch(() => setError(true));
		load();
		const t = setInterval(load, 5 * 60 * 1000);
		return () => clearInterval(t);
	}, []);

	if (error)
		return (
			<div className="bg-panel border border-rim rounded-xl px-4 py-2 flex items-center gap-2 shrink-0 text-xs text-fg-muted">
				<span className="text-caution">⚠</span> {t('Weather unavailable')}
			</div>
		);

	if (!weather?.ok || (!weather.temp && !weather.humidity)) return null;

	return (
		<div
			className={`bg-panel border border-rim rounded-xl px-4 py-3 flex items-center gap-4 shrink-0`}
		>
			<span className="text-sm text-fg-muted mr-auto tracking-widest uppercase">
				{t('Weather')}
			</span>
			{weather.temp && (
				<div className="flex items-end gap-2">
					<FaThermometerHalf className="shrink-0 text-caution" />
					<span className="font-display text-xl font-semibold text-fg leading-none">
						{weather.temp.state}
						<span className="text-sm text-fg-muted ml-1">{weather.temp.unit}</span>
					</span>
				</div>
			)}
			{weather.temp && weather.humidity && <div className="w-px h-6 bg-rim shrink-0" />}
			{weather.humidity && (
				<div className="flex items-end gap-2">
					<FaDroplet className="text-info shrink-0" />
					<span className="font-display text-xl font-semibold text-fg leading-none">
						{weather.humidity.state}
						<span className="text-sm text-fg-muted ml-1">{weather.humidity.unit || '%'}</span>
					</span>
				</div>
			)}
		</div>
	);
}
