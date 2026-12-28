import { useI18n } from '../lib/i18n';
import type { Sighting } from '../types';
import { api } from '../lib/api';
import { fmtDateTime, fmtScore, scoreBadgeClass } from '../lib/formatters';

interface Props {
	event: Sighting;
	onClick: (e: Sighting) => void;
}

export default function SightingRow({ event: ev, onClick }: Props) {
	const { t, locale } = useI18n();
	return (
		<tr
			className="hover:bg-zinc-800/40 cursor-pointer transition-colors group"
			onClick={() => onClick(ev)}
		>
			<td className="px-4 py-3">
				{ev.has_snapshot ? (
					<img
						src={api.snapshotUrl(ev.id)}
						alt={ev.species}
						className="w-14 h-10 object-cover rounded-lg"
						loading="lazy"
					/>
				) : (
					<div className="w-14 h-10 bg-zinc-800 rounded-lg flex items-center justify-center text-zinc-600 text-xs">
						—
					</div>
				)}
			</td>
			<td className="px-4 py-3">
				<span className="text-sm font-medium text-zinc-100 group-hover:text-white transition-colors">
					{ev.species}
				</span>
			</td>
			<td className="px-4 py-3">
				<span className={`text-xs font-medium px-2 py-1 rounded-full ${scoreBadgeClass(ev.score)}`}>
					{fmtScore(ev.score)}
				</span>
			</td>
			<td className="px-4 py-3 text-sm text-zinc-400 tabular-nums">
				{fmtDateTime(ev.start_time, locale)}
			</td>
			<td className="px-4 py-3 text-sm text-zinc-500 hidden md:table-cell">{ev.camera}</td>
			<td className="px-4 py-3 hidden lg:table-cell">
				<div className="flex items-center gap-2 text-zinc-600">
					{ev.has_snapshot && (
						<span title={t('Snapshot')} className="text-xs">
							📷
						</span>
					)}
					{ev.has_clip && (
						<span title={t('Clip')} className="text-xs">
							🎬
						</span>
					)}
				</div>
			</td>
		</tr>
	);
}
