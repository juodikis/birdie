interface Props {
	title?: string;
	sub?: string;
	children: React.ReactNode;
	className?: string;
}

export default function Panel({ title, sub, children, className }: Props) {
	return (
		<div className={`bg-panel border border-rim rounded-xl p-4 drop-shadow-sm ${className ?? ''}`}>
			{title && (
				<div className="mb-4">
					<div className="font-display font-semibold text-fg">{title}</div>
					{sub && <div className="text-xs text-fg-muted mt-1">{sub}</div>}
				</div>
			)}
			{children}
		</div>
	);
}
