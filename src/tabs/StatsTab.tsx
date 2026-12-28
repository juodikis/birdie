import { useI18n } from '../lib/i18n';
import { useState, useEffect } from 'react';
import { api } from '../lib/api';
import type { Stats } from '../types';
import Panel from '../components/Panel';
import KPICard from '../components/KPICard';
import Leaderboard from '../components/Leaderboard';
import LineChart from '../components/LineChart';
import BarChart from '../components/BarChart';
import Heatmap from '../components/Heatmap';
import DiversityGauge from '../components/DiversityGauge';
import StayChart from '../components/StayChart';
import TempHumidityHeatmap from '../components/TempHumidityHeatmap';
import { fmtDate } from '../lib/formatters';

type Period = '24h' | '7d' | 'month' | 'all';

export default function StatsTab({ onSpeciesClick }: { onSpeciesClick?: (s: string) => void }) {
	const { t, counts, locale } = useI18n();
	const PERIOD_LABELS: Record<Period, string> = {
		'24h': t('24 h'),
		'7d': t('7 d'),
		month: t('Month'),
		all: t('All'),
	};
	const [stats, setStats] = useState<Stats | null>(null);
	const [loading, setLoading] = useState(true);
	const [period, setPeriod] = useState<Period>('7d');
	const [showBird, setShowBird] = useState(false);

	useEffect(() => {
		setLoading(true);
		api
			.stats(showBird)
			.then(setStats)
			.catch(console.error)
			.finally(() => setLoading(false));
	}, [showBird]);

	if (loading)
		return (
			<div className="text-center py-16 text-fg-muted text-sm">{t('Loading statistics…')}</div>
		);
	if (!stats)
		return (
			<div className="text-center py-16 text-fg-muted text-sm">
				{t('Couldn’t load statistics.')}
			</div>
		);

	const leaderboard = stats.topSpeciesByPeriod?.[period] ?? stats.topSpecies;
	const fmtHour = (h: number | null) => (h !== null ? `${String(h).padStart(2, '0')}:00` : '—');

	return (
		<div className="flex flex-col gap-3 pb-6">
			{/* Options bar */}
			<div className="flex items-center">
				<label className="flex items-center gap-2 cursor-pointer select-none">
					<input
						type="checkbox"
						checked={showBird}
						onChange={e => setShowBird(e.target.checked)}
						className="accent-accent"
					/>
					<span className="text-xs text-fg-muted">{t('Show unidentified birds')}</span>
				</label>
			</div>

			{/* KPI row */}
			<div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
				<KPICard
					label={t('Unique species')}
					val={stats.species}
					sub={t('Distinct species identified')}
					accent
				/>
				<KPICard label={t('Total sightings')} val={stats.total} sub={t('All time')} />
				<KPICard label={t('Peak hour')} val={fmtHour(stats.peakHour)} sub={t('Busiest hour')} />
				<KPICard label={t('Best day')} val={stats.bestDay} sub={t('Most sightings in a day')} />
			</div>

			{/* Leaderboard + Line chart */}
			<div className="grid grid-cols-1 md:grid-cols-2 gap-3">
				<Panel title={t('Top species')} sub={t('By number of sightings')}>
					<div className="flex gap-2 mb-4 flex-wrap">
						{(['24h', '7d', 'month', 'all'] as Period[]).map(p => (
							<button
								key={p}
								onClick={() => setPeriod(p)}
								className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer border transition-all ${
									period === p
										? 'bg-fg text-panel border-fg'
										: 'bg-transparent text-fg-muted border-rim-2 hover:border-fg-muted'
								}`}
							>
								{PERIOD_LABELS[p]}
							</button>
						))}
					</div>
					<Leaderboard rows={leaderboard.slice(0, 8)} />
				</Panel>
				<Panel title={t('Daily sightings')} sub={t('30-day trend')}>
					<LineChart data={stats.daily30 ?? stats.daily14} />
				</Panel>
			</div>

			{/* Heatmap + Diversity */}
			<div className="grid grid-cols-1 md:grid-cols-2 gap-3">
				<Panel title={t('Activity by hour')} sub={t('Day of week × hour')}>
					<Heatmap hourlyByDay={stats.hourlyByDay} hourly={stats.hourly} />
				</Panel>

				{/* Temperature × humidity heatmap */}
				{stats.tempHumidityGrid && (
					<Panel title={t('Activity by weather')} sub={t('Sightings by temperature and humidity')}>
						<TempHumidityHeatmap
							grid={stats.tempHumidityGrid.grid}
							tempLabels={stats.tempHumidityGrid.tempLabels}
							humLabels={stats.tempHumidityGrid.humLabels}
							total={stats.tempHumidityGrid.total}
						/>
					</Panel>
				)}
			</div>

			{/* Stay duration */}
			<div className="grid grid-cols-1 md:grid-cols-2 gap-3">
				<Panel title={t('Visit duration by species')} sub={t('Average time each species stays')}>
					<StayChart data={stats.avgDuration ?? []} />
				</Panel>
				<Panel title={t('Species diversity')} sub={t('Diversity index')}>
					<DiversityGauge speciesCount={stats.species} />
				</Panel>
			</div>

			{/* ── Rūšių Žvalgyba ───────────────────────────────────── */}
			<div className="font-display text-lg font-semibold text-fg border-b border-rim pb-1 mt-2">
				{t('Species insights')}
			</div>

			{/* Row 1: new species per month + diversity growth */}
			<div className="grid grid-cols-1 md:grid-cols-2 gap-3">
				<Panel title={t('New species per month')} sub={t('First sightings grouped by month')}>
					{(stats.newSpeciesPerMonth?.length ?? 0) > 0 ? (
						<BarChart
							data={(stats.newSpeciesPerMonth ?? []).map(d => ({
								label: d.month,
								count: d.newSpecies,
							}))}
						/>
					) : (
						<p className="text-xs text-fg-muted py-4 text-center">{t('No data')}</p>
					)}
				</Panel>
				<Panel
					title={t('Species recorded over time')}
					sub={t('Cumulative number of unique species')}
				>
					{(stats.diversityGrowth?.length ?? 0) > 1 ? (
						<LineChart
							data={(stats.diversityGrowth ?? []).map(d => ({
								date: d.month,
								count: d.cumulative,
							}))}
						/>
					) : (
						<p className="text-xs text-fg-muted py-4 text-center">{t('No data')}</p>
					)}
				</Panel>
			</div>

			{/* Row 2: first-seen timeline (full width) */}
			<Panel title={t('First sightings')} sub={t('When each species was first detected')}>
				{(stats.firstSeenTimeline?.length ?? 0) > 0 ? (
					<ul className="divide-y divide-rim max-h-64 overflow-y-auto text-sm">
						{(stats.firstSeenTimeline ?? []).map(row => (
							<li
								key={row.species}
								onClick={() => onSpeciesClick?.(row.species)}
								className={`flex justify-between items-center py-2 px-1 rounded ${onSpeciesClick ? 'cursor-pointer hover:bg-panel-2' : ''}`}
							>
								<span className="text-fg font-medium">{row.species}</span>
								<span className="text-fg-muted text-xs">{fmtDate(row.first_seen, locale)}</span>
							</li>
						))}
					</ul>
				) : (
					<p className="text-xs text-fg-muted py-4 text-center">{t('No data')}</p>
				)}
			</Panel>

			{/* Row 3: regularity + audio-only species */}
			<div className="grid grid-cols-1 md:grid-cols-2 gap-3">
				<Panel
					title={t('Visit frequency')}
					sub={t('Percentage of days each species appeared since its first sighting')}
				>
					{(stats.speciesRegularity?.length ?? 0) > 0 ? (
						<ul className="divide-y divide-rim text-sm">
							{(stats.speciesRegularity ?? []).map(row => (
								<li
									key={row.species}
									onClick={() => onSpeciesClick?.(row.species)}
									className={`flex items-center gap-2 py-2 px-1 rounded ${onSpeciesClick ? 'cursor-pointer hover:bg-panel-2' : ''}`}
								>
									<span className="flex-1 text-fg font-medium truncate">{row.species}</span>
									<span className="text-fg-muted text-xs shrink-0">
										{counts.days(row.activeDays)}
									</span>
									<span
										className={`text-xs font-bold shrink-0 w-10 text-right ${row.pct >= 50 ? 'text-accent' : row.pct >= 20 ? 'text-caution' : 'text-fg-muted'}`}
									>
										{row.pct}%
									</span>
								</li>
							))}
						</ul>
					) : (
						<p className="text-xs text-fg-muted py-4 text-center">{t('No data')}</p>
					)}
				</Panel>
				<Panel
					title={t('Audio-only species')}
					sub={counts.audioOnly(stats.audioOnlySpecies?.count ?? 0)}
				>
					{(stats.audioOnlySpecies?.count ?? 0) > 0 ? (
						<ul className="divide-y divide-rim text-sm">
							{(stats.audioOnlySpecies?.list ?? []).map(row => (
								<li
									key={row.species}
									onClick={() => onSpeciesClick?.(row.species)}
									className={`flex justify-between items-center py-2 px-1 rounded ${onSpeciesClick ? 'cursor-pointer hover:bg-panel-2' : ''}`}
								>
									<span className="text-fg font-medium">{row.species}</span>
									<span className="text-fg-muted text-xs">{row.audio_count}×</span>
								</li>
							))}
						</ul>
					) : (
						<p className="text-xs text-fg-muted py-4 text-center">{t('No audio-only species')}</p>
					)}
				</Panel>
			</div>
		</div>
	);
}
