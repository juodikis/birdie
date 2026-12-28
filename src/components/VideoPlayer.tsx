import { useI18n } from '../lib/i18n';
import { useRef } from 'react';
import type { Sighting } from '../types';
import { api } from '../lib/api';
import { fmtDate, fmtTime } from '../lib/formatters';

export default function VideoPlayer({ ev }: { ev: Sighting }) {
	const { locale } = useI18n();
	const videoRef = useRef<HTMLVideoElement>(null);
	return (
		<div className="relative rounded-lg overflow-hidden aspect-video bg-canvas">
			<div className="absolute inset-0 bg-linear-to-r from-primary/10 to-accent/10" />
			<div className="absolute top-3 left-3 flex gap-2 items-center z-2">
				<div className="rounded px-2 py-1 text-xs font-mono bg-black/50 text-white">
					CAM · {fmtDate(ev.start_time, locale)}
				</div>
				<div className="rounded px-2 py-1 text-xs font-mono bg-black/50 text-white">
					{fmtTime(ev.start_time, locale)}
				</div>
			</div>
			<video
				ref={videoRef}
				controls
				src={api.clipUrl(ev.id)}
				muted
				autoPlay
				className="absolute inset-0 w-full h-full object-contain"
			/>
		</div>
	);
}
