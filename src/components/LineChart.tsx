interface Props {
	data: { date: string; count: number }[];
}

export default function LineChart({ data }: Props) {
	const W = 500,
		H = 108,
		pad = { t: 8, r: 8, b: 28, l: 28 };
	const max = Math.max(...data.map(d => d.count), 1);
	const iw = W - pad.l - pad.r,
		ih = H - pad.t - pad.b;
	const pts = data.map(
		(_, i) =>
			[pad.l + (i / (data.length - 1)) * iw, pad.t + ih - (data[i].count / max) * ih] as [
				number,
				number,
			]
	);
	const path = pts
		.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`)
		.join(' ');
	const area = `${path} L${pts[pts.length - 1][0]},${pad.t + ih} L${pts[0][0]},${pad.t + ih} Z`;
	const marks = [0, 7, 14, 21, data.length - 1].filter(i => i < data.length);

	return (
		<svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible">
			<defs>
				<linearGradient id="lg1" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stopColor="var(--green)" stopOpacity=".2" />
					<stop offset="100%" stopColor="var(--green)" stopOpacity=".01" />
				</linearGradient>
			</defs>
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
						<text x={pad.l - 4} y={y + 3.5} textAnchor="end" fontSize="9" className="text-fg-muted">
							{v}
						</text>
					</g>
				);
			})}
			<path d={area} fill="url(#lg1)" />
			<path
				d={path}
				fill="none"
				className="stroke-accent"
				strokeWidth="2"
				strokeLinejoin="round"
				strokeLinecap="round"
			/>
			{marks.map(i => (
				<g key={i}>
					<circle cx={pts[i][0]} cy={pts[i][1]} r="3" className="fill-accent" />
					<text x={pts[i][0]} y={H - 5} textAnchor="middle" fontSize="9" className="text-fg-muted">
						{data[i].date.slice(5)}
					</text>
				</g>
			))}
		</svg>
	);
}
