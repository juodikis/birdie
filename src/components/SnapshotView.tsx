import { useI18n } from '../lib/i18n';
import type { Sighting } from '../types';
import { api } from '../lib/api';
import { fmtDate, fmtTime, fmtScore } from '../lib/formatters';
import { FaImage } from 'react-icons/fa';

export default function SnapshotView({ ev }: { ev: Sighting }) {
	const { t, locale } = useI18n();
	if (ev.has_snapshot) {
		return (
			<div className="relative rounded-lg overflow-hidden bg-black">
				<img
					src={api.snapshotUrl(ev.id)}
					alt={ev.species}
					className="w-full object-contain max-h-80 block"
				/>
				<div className="absolute top-2 left-3 flex gap-2">
					<div className="rounded px-2 py-1 text-xs font-mono bg-black/50 text-white">
						{t('SNAPSHOT ·')} {fmtDate(ev.start_time, locale)}
					</div>
					<div className="rounded px-2 py-1 text-xs font-mono bg-black/50 text-white">
						{fmtTime(ev.start_time, locale)}
					</div>
				</div>
				<div className="absolute bottom-2 right-3 text-xs font-mono text-white/50">
					AI · {fmtScore(ev.score)} {t('confidence')}
				</div>
			</div>
		);
	}

	return (
		<div className="relative rounded-lg overflow-hidden aspect-video bg-purple-100 border-purple-300">
			<div className="absolute inset-0 flex items-center justify-center">
				<FaImage className="w-20 h-20 text-accent" />
			</div>
			<div className="absolute top-3 left-3 rounded px-2 py-1 text-xs font-mono bg-black/45 text-white/20">
				{t('NO SNAPSHOT')}
			</div>
		</div>
	);
}
