import { useI18n } from '../lib/i18n';
interface Props {
	hourlyByDay: number[][] | undefined;
	hourly: number[];
}

export default function Heatmap({ hourlyByDay, hourly }: Props) {
	const { t } = useI18n();
	const DAYS = [t('Sun'), t('Mon'), t('Tue'), t('Wed'), t('Thu'), t('Fri'), t('Sat')];
	const grid: number[][] =
		hourlyByDay && hourlyByDay.length === 7
			? hourlyByDay
			: Array.from({ length: 7 }, () => hourly.map(v => Math.round(v / 7)));
	const max = Math.max(...grid.flat(), 1);

	return (
		<div className="overflow-x-auto">
			<div className="min-w-max">
				{/* Hour labels */}
				<div className="grid grid-cols-25 mb-1">
					<div className="text-fg-muted leading-none" />
					{Array.from({ length: 24 }, (_, h) => (
						<div key={h} className="text-center text-xs text-fg-muted leading-none">
							{h % 3 === 0 ? `${h}h` : ''}
						</div>
					))}
				</div>

				{/* Rows */}
				{DAYS.map((day, di) => (
					<div key={day} className="grid grid-cols-25 items-center gap-1 mb-1">
						<div className="min-h-6 text-right items-center text-[10px] text-fg-muted leading-none">
							{day}
						</div>
						{Array.from({ length: 24 }, (_, h) => {
							const v = grid[di][h];
							const op = v === 0 ? 0.04 : 0.08 + (v / max) * 0.88;
							return (
								<div
									key={h}
									title={v > 0 ? `${day} ${h}:00 — ${v}` : undefined}
									className="w-full h-full rounded-md bg-accent mx-px"
									style={{ opacity: op }}
								/>
							);
						})}
					</div>
				))}
			</div>
		</div>
	);
}
