import { useI18n } from '../lib/i18n';
import { useEffect, useRef, useState, useCallback } from 'react';
import type { Sighting } from '../types';
import { api } from '../lib/api';
import { FaPause, FaPlay } from 'react-icons/fa';

interface BirdNetInfo {
	ok: boolean;
	birdnetId: number | null;
	scientificName: string | null;
	birdImageUrl: string | null;
	clipName: string | null;
	audioUrl: string | null;
	spectrogramUrl: string | null;
}

function fmt(s: number) {
	if (!isFinite(s)) return '0:00';
	const m = Math.floor(s / 60);
	const sec = Math.floor(s % 60);
	return `${m}:${sec.toString().padStart(2, '0')}`;
}

function AudioPlayer({
	audioUrl,
	spectrogramUrl,
}: {
	audioUrl: string;
	spectrogramUrl: string | null;
}) {
	const { t } = useI18n();
	const audioRef = useRef<HTMLAudioElement>(null);
	const [playing, setPlaying] = useState(false);
	const [currentTime, setCurrentTime] = useState(0);
	const [duration, setDuration] = useState(0);
	const [dragging, setDragging] = useState(false);

	const progress = duration > 0 ? currentTime / duration : 0;

	useEffect(() => {
		const a = audioRef.current;
		if (!a) return;
		const onTime = () => {
			if (!dragging) setCurrentTime(a.currentTime);
		};
		const onDuration = () => setDuration(a.duration);
		const onPlay = () => setPlaying(true);
		const onPause = () => setPlaying(false);
		const onEnded = () => {
			setPlaying(false);
			setCurrentTime(0);
		};
		a.addEventListener('timeupdate', onTime);
		a.addEventListener('durationchange', onDuration);
		a.addEventListener('loadedmetadata', onDuration);
		a.addEventListener('play', onPlay);
		a.addEventListener('pause', onPause);
		a.addEventListener('ended', onEnded);
		return () => {
			a.removeEventListener('timeupdate', onTime);
			a.removeEventListener('durationchange', onDuration);
			a.removeEventListener('loadedmetadata', onDuration);
			a.removeEventListener('play', onPlay);
			a.removeEventListener('pause', onPause);
			a.removeEventListener('ended', onEnded);
		};
	}, [dragging]);

	const togglePlay = () => {
		const a = audioRef.current;
		if (!a) return;
		// eslint-disable-next-line @typescript-eslint/no-unused-expressions
		playing ? a.pause() : a.play();
	};

	const seekFromEvent = useCallback(
		(e: React.MouseEvent<HTMLElement> | React.TouchEvent<HTMLElement>) => {
			const el = e.currentTarget as HTMLElement;
			const rect = el.getBoundingClientRect();
			const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
			const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
			const a = audioRef.current;
			if (a && duration > 0) {
				a.currentTime = ratio * duration;
				setCurrentTime(ratio * duration);
			}
		},
		[duration]
	);

	return (
		<div className="flex flex-col gap-0">
			<audio ref={audioRef} src={audioUrl} preload="metadata" />

			{/* Spectrogram + playhead */}
			<div
				className="relative w-full cursor-pointer select-none overflow-hidden bg-black"
				style={{ borderRadius: spectrogramUrl ? '8px 8px 0 0' : '8px' }}
				onClick={seekFromEvent}
				onMouseDown={() => setDragging(true)}
				onMouseUp={e => {
					setDragging(false);
					seekFromEvent(e);
				}}
				onMouseMove={e => {
					if (dragging) seekFromEvent(e);
				}}
				onMouseLeave={() => setDragging(false)}
			>
				{spectrogramUrl ? (
					<img
						src={spectrogramUrl}
						alt={t('Spectrogram')}
						className="w-full object-cover block"
						draggable={false}
					/>
				) : (
					/* Fallback: simple waveform placeholder */
					<div className="w-full h-24 flex items-center justify-center text-fg-muted text-xs">
						{t('Spectrogram unavailable')}
					</div>
				)}

				{/* Playhead line */}
				<div
					className="absolute top-0 bottom-0 w-1 bg-white/90 pointer-events-none transition-none"
					style={{ left: `${progress * 100}%` }}
				/>
			</div>

			{/* Controls bar */}
			<div className="flex items-center gap-3 px-3 py-2 bg-panel-2 rounded-b-lg border border-t-0 border-rim">
				{/* Play/Pause */}
				<button
					type="button"
					onClick={togglePlay}
					className="w-8 h-8 rounded-full bg-accent flex items-center justify-center shrink-0 hover:opacity-80 transition-opacity text-white"
				>
					{playing ? <FaPause className="h-3 w-3" /> : <FaPlay className="h-3 w-3" />}
				</button>

				{/* Progress bar (clickable) */}
				<div
					className="flex-1 h-2 bg-rim rounded-full cursor-pointer relative overflow-hidden"
					onClick={seekFromEvent}
				>
					<div
						className="absolute left-0 top-0 bottom-0 bg-accent rounded-full transition-none"
						style={{ width: `${progress * 100}%` }}
					/>
				</div>

				{/* Time */}
				<span className="text-xs text-fg-muted font-mono tabular-nums shrink-0">
					{fmt(currentTime)} / {fmt(duration)}
				</span>
			</div>
		</div>
	);
}

export default function AudioView({ ev }: { ev: Sighting }) {
	const { t } = useI18n();
	const [info, setInfo] = useState<BirdNetInfo | null>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		setLoading(true);
		api
			.birdnetInfo(ev.id)
			.then(d => setInfo(d))
			.catch(() => setInfo(null))
			.finally(() => setLoading(false));
	}, [ev.id]);

	if (loading) {
		return (
			<div className="flex items-center justify-center h-32 text-fg-muted text-sm">
				{t('Loading…')}
			</div>
		);
	}

	if (!info?.ok || !info.audioUrl) {
		return (
			<div className="flex items-center justify-center h-32 text-fg-muted text-sm">
				{t('Audio recording unavailable')}
			</div>
		);
	}

	return <AudioPlayer audioUrl={info.audioUrl} spectrogramUrl={info.spectrogramUrl} />;
}
