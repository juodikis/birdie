import { useI18n } from '../lib/i18n';
interface Props {
	speciesCount: number;
	totalExpected?: number;
}

export default function DiversityGauge({ speciesCount, totalExpected = 60 }: Props) {
	const { t, counts } = useI18n();
	const pct = Math.min(100, Math.round((speciesCount / totalExpected) * 100));
	const r = 38,
		circ = 2 * Math.PI * r;

	return (
		<div className="flex items-center gap-5">
			<div className="relative w-22 h-22 shrink-0">
				<svg width="90" height="90" viewBox="0 0 90 90">
					<circle cx="45" cy="45" r={r} fill="none" stroke="var(--surface3)" strokeWidth="7" />
					<circle
						cx="45"
						cy="45"
						r={r}
						fill="none"
						className="stroke-accent"
						strokeWidth="7"
						strokeDasharray={`${(circ * pct) / 100} ${circ * (1 - pct / 100)}`}
						strokeLinecap="round"
						transform="rotate(-90 45 45)"
					/>
				</svg>
				<div className="absolute inset-0 flex flex-col items-center justify-center">
					<span className="font-display text-lg font-semibold text-fg leading-none">{pct}%</span>
					<span className="text-[8px] text-fg-muted tracking-widest mt-1">{t('INDEX')}</span>
				</div>
			</div>
			<div className="flex-1">
				<div className="text-sm font-semibold text-fg mb-1">{counts.detected(speciesCount)}</div>
				<div className="text-xs text-fg-muted mb-3">{counts.garden(totalExpected)}</div>
				<div className="inline-flex items-center gap-2 bg-accent-lt border border-accent rounded-lg px-3 py-2">
					<span className="text-base leading-none">✦</span>
					<div>
						<div className="text-xs font-bold text-accent tracking-wider">{t('DIVERSITY')}</div>
						<div className="text-xs text-fg mt-1">
							{pct >= 80
								? t('Excellent diversity')
								: pct >= 50
									? t('Good diversity')
									: pct >= 25
										? t('Growing collection')
										: t('Just getting started')}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
