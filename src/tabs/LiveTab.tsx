import { useI18n } from '../lib/i18n';
import { useState, useEffect } from 'react';
import type { WsStatus, Sighting, Config } from '../types';
import { api } from '../lib/api';
import ActivityRow from '../components/ActivityRow';
import CameraView from '../components/CameraView';
import WeatherWidget from '../components/WeatherWidget';
import TopVisitor from '../components/TopVisitor';
import { GoFoldUp, GoFoldDown } from 'react-icons/go';
import BirdIcon from '../components/BirdIcon.tsx';

interface Props {
	wsStatus: WsStatus;
	liveEvents: Sighting[];
	config: Config | null;
	onEventClick: (e: Sighting) => void;
}

export default function LiveTab({ wsStatus, liveEvents, config, onEventClick }: Props) {
	const { t } = useI18n();
	const [todayCount, setTodayCount] = useState<number | null>(null);
	const [topVisitor, setTopVisitor] = useState<{ species: string; count: number } | null>(null);
	const [collapsed, setCollapsed] = useState<boolean>(false);
	const camera = config?.camera || wsStatus.camera;

	useEffect(() => {
		api
			.stats()
			.then(s => {
				setTodayCount(s.today);
				const top24h = s.topSpeciesByPeriod?.['24h']?.find(t => t.species.toLowerCase() !== 'bird');
				setTopVisitor(top24h ?? null);
			})
			.catch(() => {});
	}, [liveEvents.length]);

	const speciesCount = new Set(liveEvents.map(s => s.species)).size;
	const avgScore =
		liveEvents.length > 0
			? Math.round(
					(liveEvents.slice(0, 50).reduce((a, s) => a + s.score, 0) /
						Math.min(50, liveEvents.length)) *
						100
				)
			: 0;

	const collapseCls = `grid transition-all duration-300 ease-in-out ${
		collapsed ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'
	}`;

	return (
		<div className="flex flex-col md:flex-row gap-3 h-full overflow-hidden">
			{/* Left: camera + stats */}
			<div
				className={`flex flex-col min-h-50 w-full grow-0 shrink-0 md:shrink ${collapsed ? 'gap-0' : 'gap-3'}`}
			>
				<CameraView camera={camera ?? ''} />

				{/* Stat cards */}
				<div className={collapseCls}>
					<div className="overflow-hidden">
						<div className="grid grid-cols-3 gap-2 pb-px">
							{[
								{ label: t('Sightings today'), val: todayCount ?? '—' },
								{ label: t('Species in feed'), val: speciesCount },
								{ label: t('Avg. confidence'), val: `${avgScore}%` },
							].map(k => (
								<div
									key={k.label}
									className="flex-1 bg-panel border border-rim rounded-xl px-4 py-3 drop-shadow-sm"
								>
									<div className="text-xs text-fg-muted">{k.label}</div>
									<div className="font-display text-2xl font-semibold text-fg mt-1">{k.val}</div>
								</div>
							))}
							{topVisitor ? (
								<TopVisitor species={topVisitor.species} count={topVisitor.count} />
							) : (
								<div className="bg-panel border border-rim rounded-xl flex items-center px-4 gap-3 shrink-0  col-span-3">
									<div className="min-w-12">
										<BirdIcon inverted color="fill-accent" size={36} />
									</div>
									<div>
										<div className="text-xs text-fg-muted uppercase tracking-wider font-semibold">
											{t('Most frequent visitor today')}
										</div>
										<div className="text-fg-muted text-sm mt-1">{t('No sightings yet…')}</div>
									</div>
								</div>
							)}
						</div>
					</div>
				</div>

				{/* Top visitor */}
				<div className={collapseCls}>
					<div className="overflow-hidden pb-px"></div>
				</div>
			</div>

			{/* Right: weather + activity list */}
			<div
				className={`flex flex-col md:max-w-90 md:w-full min-h-0 overflow-hidden ${collapsed ? 'gap-0' : 'gap-3'}`}
			>
				{/* WS status */}
				<div
					className={`hidden md:flex items-center gap-2 px-3 py-2 rounded-lg text-xs border shrink-0 ${
						wsStatus.connected
							? 'bg-accent-lt border-accent text-accent-dk'
							: 'bg-panel border-rim text-fg-muted'
					}`}
				>
					<div
						className={`w-2 h-2 rounded-full shrink-0 ${wsStatus.connected ? 'bg-accent animate-pulse' : 'bg-fg-muted'}`}
					/>
					{wsStatus.connected ? t('Receiving detections') : t('Connecting to the live feed…')}
				</div>

				{/* Weather */}
				<div className={collapseCls}>
					<div className="overflow-hidden pb-px">
						<WeatherWidget />
					</div>
				</div>

				<div className="bg-panel border border-rim rounded-xl flex flex-col overflow-hidden dropshadow-md min-h-0 flex-1">
					<div
						className={`px-4 border-b border-rim shrink-0 flex justify-between items-center py-3`}
					>
						<span className="font-display font-semibold text-fg">{t('Recent sightings')}</span>
						<button
							type="button"
							onClick={() => setCollapsed(c => !c)}
							className="flex md:hidden items-center px-2 py-2 rounded-lg text-sm font-medium cursor-pointer bg-panel-2 border border-rim-2 text-fg whitespace-nowrap hover:border-fg-muted transition-colors justify-between"
						>
							{collapsed ? <GoFoldDown /> : <GoFoldUp />}
						</button>
					</div>
					<div className="overflow-y-auto flex-1">
						{liveEvents.length === 0 ? (
							<div className="flex flex-col items-center justify-center h-full py-10 text-fg-muted gap-2">
								<span className="text-3xl opacity-40">🔭</span>
								<p className="text-sm">{t('Waiting for detections…')}</p>
							</div>
						) : (
							liveEvents
								.filter(s => s.species.toLowerCase() !== 'bird')
								.slice(0, 20)
								.map((s, i, arr) => (
									<ActivityRow
										key={s.id}
										s={s}
										last={i === arr.length - 1}
										onSelect={onEventClick}
									/>
								))
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
