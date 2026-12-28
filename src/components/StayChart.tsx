import { useI18n } from '../lib/i18n';
interface Props {
	data: { species: string; avgMinutes: number }[];
}

export default function StayChart({ data }: Props) {
	const { t, locale } = useI18n();
	const max = Math.max(...data.map(d => d.avgMinutes), 1);
	return (
		<div className="flex flex-col gap-2">
			{data.map(d => {
				let h = 0;
				for (let j = 0; j < d.species.length; j++) h = (h * 31 + d.species.charCodeAt(j)) & 0xffff;
				const barColor = `hsl(${(h % 280) + 40},38%,48%)`;
				return (
					<div key={d.species} className="flex items-center gap-3">
						<div className="w-36 text-xs text-fg text-right shrink-0 truncate">{d.species}</div>
						<div className="flex-1 h-4 bg-panel-3 rounded-sm overflow-hidden">
							<div
								className="h-full rounded-sm opacity-65"
								style={{ width: `${(d.avgMinutes / max) * 100}%`, background: barColor }}
							/>
						</div>
						<div className="w-11 text-xs font-bold text-caution shrink-0 text-right">
							{d.avgMinutes.toLocaleString(locale, {
								minimumFractionDigits: 1,
								maximumFractionDigits: 1,
							})}
							m
						</div>
					</div>
				);
			})}
			{data.length === 0 && (
				<p className="text-sm text-fg-muted">{t('No visit duration data yet.')}</p>
			)}
		</div>
	);
}
