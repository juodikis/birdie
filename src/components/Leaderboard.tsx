import { useI18n } from '../lib/i18n';
interface Props {
	rows: { species: string; count: number }[];
}

export default function Leaderboard({ rows }: Props) {
	const { t } = useI18n();
	const max = rows[0]?.count ?? 1;
	return (
		<div className="flex flex-col gap-3">
			{rows.map(({ species, count }, i) => {
				let h = 0;
				for (let j = 0; j < species.length; j++) h = (h * 31 + species.charCodeAt(j)) & 0xffff;
				const barColor = `hsl(${(h % 280) + 40},38%,48%)`;
				return (
					<div key={species} className="flex items-center gap-3">
						<span className="text-xs text-fg-muted w-4 text-right shrink-0">{i + 1}</span>
						<div className="flex-1 min-w-0">
							<div className="flex justify-between mb-1">
								<span className="text-sm font-medium text-fg truncate">{species}</span>
								<span className="text-sm font-bold text-accent ml-2 shrink-0">{count}</span>
							</div>
							<div className="h-1 bg-panel-3 rounded-sm overflow-hidden">
								<div
									className="h-full rounded-sm opacity-65"
									style={{ width: `${(count / max) * 100}%`, background: barColor }}
								/>
							</div>
						</div>
					</div>
				);
			})}
			{rows.length === 0 && (
				<p className="text-sm text-fg-muted">{t('No data for this period.')}</p>
			)}
		</div>
	);
}
