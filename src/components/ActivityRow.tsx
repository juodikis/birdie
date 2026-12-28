import { useI18n } from '../lib/i18n';
import type { Sighting } from '../types';
import { api } from '../lib/api';
import { fmtRelativeTime } from '../lib/formatters';
import BirdThumb from './BirdThumb';
import ScorePill from './ScorePill';
import Badge from './Badge';

interface Props {
	s: Sighting;
	last: boolean;
	onSelect: (s: Sighting) => void;
}

export default function ActivityRow({ s, last, onSelect }: Props) {
	const { locale } = useI18n();
	const isAudio = s.source === 'audio';

	let thumb = <BirdThumb species={s.species} size={12} />;

	if (isAudio && s.bird_image_url) {
		thumb = (
			<img
				src={s.bird_image_url}
				alt={s.species}
				className="aspect-video h-12 rounded-lg object-cover shrink-0"
			/>
		);
	} else if (s.has_snapshot && !isAudio) {
		thumb = (
			<img
				src={api.snapshotUrl(s.id)}
				alt={s.species}
				className="aspect-video h-12 rounded-lg object-cover shrink-0"
			/>
		);
	}

	return (
		<div
			onClick={() => onSelect(s)}
			className={`flex items-center gap-3 px-4 py-3 hover:bg-panel-2 transition-colors cursor-pointer ${!last ? 'border-b border-rim' : ''}`}
		>
			{thumb}
			<div className="flex-1 min-w-0">
				<div className="flex items-center gap-2 flex-wrap justify-between">
					<span className="text-sm font-semibold text-fg truncate">{s.species}</span>
					{isAudio && <Badge type="audio" />}
					{s.has_clip && !isAudio && <Badge type="video" />}
				</div>
				<div className="text-xs text-fg-muted mt-1 flex justify-between">
					{fmtRelativeTime(s.start_time, locale)}
					<ScorePill score={s.score} />
				</div>
			</div>
		</div>
	);
}
