import { useI18n } from '../lib/i18n';
interface Props {
	label: string;
	val: string | number;
	sub?: string;
	accent?: boolean;
}

export default function KPICard({ label, val, sub, accent }: Props) {
	const { locale } = useI18n();
	return (
		<div className="bg-panel border border-rim rounded-xl px-4 py-4 drop-shadow-sm">
			<div className="text-xs font-semibold tracking-widest text-fg-muted uppercase mb-2">
				{label}
			</div>
			<div
				className={`font-display text-3xl font-semibold leading-none tracking-tight ${accent ? 'text-accent' : ''}`}
			>
				{typeof val === 'number' ? val.toLocaleString(locale) : val}
			</div>
			{sub && <div className="text-xs text-fg-muted mt-2">{sub}</div>}
		</div>
	);
}
