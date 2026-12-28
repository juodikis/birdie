interface Props {
	data: { label: string; count: number }[];
	color?: string;
}

export default function BarChart({ data, color = 'var(--green)' }: Props) {
	const W = 500,
		H = 120,
		pad = { t: 8, r: 8, b: 36, l: 28 };
	const max = Math.max(...data.map(d => d.count), 1);
	const iw = W - pad.l - pad.r;
	const ih = H - pad.t - pad.b;
	const bw = Math.max(2, (iw / data.length) * 0.6);
	const gap = iw / data.length;

	return (
		<svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible">
			{[0, Math.round(max / 2), max].map(v => {
				const y = pad.t + ih - (v / max) * ih;
				return (
					<g key={v}>
						<line
							x1={pad.l}
							y1={y}
							x2={pad.l + iw}
							y2={y}
							stroke="var(--border)"
							strokeWidth="1"
							strokeDasharray="3 4"
						/>
						<text
							x={pad.l - 4}
							y={y + 3.5}
							textAnchor="end"
							fontSize="9"
							className="fill-[var(--fg-muted)]"
						>
							{v}
						</text>
					</g>
				);
			})}
			{data.map((d, i) => {
				const x = pad.l + i * gap + gap / 2;
				const barH = (d.count / max) * ih;
				const y = pad.t + ih - barH;
				const label = d.label.length > 7 ? d.label.slice(5) : d.label;
				return (
					<g key={d.label}>
						<rect
							x={x - bw / 2}
							y={y}
							width={bw}
							height={barH}
							fill={color}
							opacity="0.75"
							rx="2"
						/>
						<text
							x={x}
							y={H - 4}
							textAnchor="middle"
							fontSize="8"
							className="fill-[var(--fg-muted)]"
							transform={data.length > 8 ? `rotate(-45,${x},${H - 4})` : undefined}
						>
							{label}
						</text>
					</g>
				);
			})}
		</svg>
	);
}
