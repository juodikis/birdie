export default function ScorePill({ score }: { score: number }) {
	const pct = Math.round(score * 100);
	const cls = pct >= 80 ? 'text-accent' : pct >= 50 ? 'text-caution' : 'text-fg-muted';
	const dot = pct >= 80 ? 'bg-accent' : pct >= 50 ? 'bg-caution' : 'bg-fg-muted';
	return (
		<span className={`text-xs font-bold inline-flex items-center gap-1 ${cls}`}>
			<span className={`w-2 h-2 rounded-full inline-block ${dot}`} />
			{pct}%
		</span>
	);
}
