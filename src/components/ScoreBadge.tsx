export default function ScoreBadge({ score }: { score: number }) {
	const pct = Math.round(score * 100);
	const cls =
		pct >= 80
			? 'text-accent bg-accent-lt'
			: pct >= 50
				? 'text-caution bg-caution-lt'
				: 'text-fg-muted bg-panel-3';
	return (
		<span className={`text-xs font-bold inline-flex items-center px-2 py-1 rounded-full ${cls}`}>
			{pct}%
		</span>
	);
}
