import { useI18n } from '../lib/i18n';
import type { Sighting } from '../types';
import { api } from '../lib/api';
import { fmtDate, fmtTime } from '../lib/formatters';
import { durationMins } from '../lib/species';
import BirdThumb from './BirdThumb';
import Badge from './Badge';
import ScoreBadge from './ScoreBadge';
import { FaCheck } from 'react-icons/fa';

interface Props {
	s: Sighting;
	onSelect: (s: Sighting) => void;
	selectable?: boolean;
	selected?: boolean;
	onToggleSelect?: (id: string) => void;
}

export default function TLCard({ s, onSelect, selectable, selected, onToggleSelect }: Props) {
	const { locale } = useI18n();
	const dur = durationMins(s.start_time, s.end_time);
	const isAudio = s.source === 'audio';

	function handleClick() {
		if (selectable && onToggleSelect) onToggleSelect(s.id);
		else onSelect(s);
	}

	let thumb = <BirdThumb species={s.species} size={14} />;

	if (isAudio && s.bird_image_url) {
		thumb = (
			<img
				src={s.bird_image_url}
				alt={s.species}
				className="aspect-video h-14 rounded-lg object-cover shrink-0"
			/>
		);
	} else if (s.has_snapshot && !isAudio) {
		thumb = (
			<img
				src={api.snapshotUrl(s.id)}
				alt={s.species}
				className="aspect-video h-14 rounded-lg object-cover shrink-0"
			/>
		);
	}

	return (
		<div
			onClick={handleClick}
			className={`flex gap-3 p-3 md:p-4 bg-panel border rounded-xl drop-shadow-sm transition-all duration-150 cursor-pointer
        ${
					selected
						? 'border-accent bg-accent/5'
						: 'border-rim hover:border-rim-2 hover:bg-panel-2 hover:drop-shadow-md'
				}`}
		>
			{/* Checkbox (selection mode) */}
			{selectable && (
				<div className="flex items-center shrink-0">
					<div
						className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all
            ${selected ? 'bg-accent border-accent' : 'border-rim-2 bg-panel-2'}`}
					>
						{selected && <FaCheck className="text-white h-3 w-3" />}
					</div>
				</div>
			)}

			{thumb}
			<div className="flex-1 min-w-0">
				<div className="flex items-center gap-2 flex-wrap">
					<span className="font-display font-semibold text-fg">{s.species}</span>
					<Badge type={isAudio ? 'audio' : 'video'} />
				</div>
				<div className="flex items-center gap-2 mt-2 flex-wrap">
					<span className="text-xs text-fg-muted">
						{fmtDate(s.start_time, locale)} · {fmtTime(s.start_time, locale)}
					</span>
				</div>
			</div>
			<div className="shrink-0 flex flex-col items-end gap-2">
				<ScoreBadge score={s.score} />
				{dur !== null && (
					<span className="text-xs text-fg-mid">{dur.toLocaleString(locale)} min</span>
				)}
			</div>
		</div>
	);
}
