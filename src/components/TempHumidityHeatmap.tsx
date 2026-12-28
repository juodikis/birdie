import { useI18n } from '../lib/i18n';
interface Props {
	grid: number[][]; // [tempBin 0-7][humBin 0-9]
	tempLabels: string[];
	humLabels: string[];
	total: number;
}

export default function TempHumidityHeatmap({ grid, tempLabels, humLabels, total }: Props) {
	const { t } = useI18n();
	if (total === 0) {
		return (
			<div className="text-center py-10 text-fg-muted text-sm">
				{t('No weather data recorded.')}
			</div>
		);
	}

	const max = Math.max(...grid.flat(), 1);

	return (
		<div className="overflow-x-auto">
			<div className="min-w-max">
				{/* Humidity column labels */}
				<div className="grid grid-cols-10 mb-1">
					<div className="leading-none" />
					{humLabels.map((label, hi) => (
						<div key={hi} className="text-center text-[8px] text-fg-muted leading-none">
							{label}
						</div>
					))}
				</div>

				{/* Rows (temperature) */}
				{tempLabels.map((label, ti) => (
					<div key={ti} className="grid grid-cols-11 items-center mb-1">
						<div className="text-right pr-2 text-[8px] text-fg-muted leading-none">{label}</div>
						{humLabels.map((_, hi) => {
							const v = grid[ti]?.[hi] ?? 0;
							const op = v === 0 ? 0.04 : 0.08 + (v / max) * 0.88;
							return (
								<div
									key={hi}
									title={v > 0 ? `${label} / ${humLabels[hi]}% — ${v}` : undefined}
									className="h-6 grow rounded-md bg-accent mx-px flex items-center justify-center"
									style={{ opacity: op }}
								>
									{v > 0 && (
										<span
											className="text-xs font-semibold text-white leading-none"
											style={{ opacity: Math.min(1, op * 2) }}
										>
											{v}
										</span>
									)}
								</div>
							);
						})}
					</div>
				))}

				{/* Humidity axis label */}
				<div className="flex mt-2">
					<div className="text-xs text-fg-muted opacity-60 text-center w-full">
						{t('Humidity (%)')}
					</div>
				</div>
			</div>
		</div>
	);
}
