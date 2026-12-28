import { useI18n } from '../lib/i18n';
import { useEffect, useState } from 'react';
import { TbPhoto, TbVideo, TbInfoHexagonFilled, TbMicrophoneFilled } from 'react-icons/tb';
import type { Sighting } from '../types';
import { api } from '../lib/api';
import { fmtDate, fmtTime } from '../lib/formatters';
import { durationMins } from '../lib/species';
import { FaGoogle, FaTrash } from 'react-icons/fa';
import VideoPlayer from './VideoPlayer';
import SnapshotView from './SnapshotView';
import AudioView from './AudioView';
import DeleteModal from './DeleteModal';

interface Props {
	event: Sighting;
	onClose: () => void;
	onDeleted?: (id: string) => void;
	/** If provided, skip the password DeleteModal and call directly (e.g. admin context) */
	onDelete?: (id: string) => Promise<void>;
}

export default function EventModal({ event: ev, onClose, onDeleted, onDelete }: Props) {
	const { t, language, locale } = useI18n();
	const INFO_LABELS: Record<string, string> = {
		latin_name: t('Scientific name'),
		range: t('Range'),
		size: t('Size'),
		habitat: t('Habitat'),
		plumage: t('Plumage'),
		diet: t('Diet'),
		song: t('Song'),
		best_season: t('Best season'),
		conservation_status: t('Conservation status'),
	};
	const activeTab = ev.has_clip && ev.source !== 'audio' ? 'snapshot' : 'audio';
	const [tab, setTab] = useState<'snapshot' | 'video' | 'info' | 'audio'>(activeTab);
	const [delMode, setDelMode] = useState(false);
	const [delLoading, setDelLoading] = useState(false);
	const [birdInfo, setBirdInfo] = useState<Record<string, string> | null>(null);
	const [infoLoading, setInfoLoading] = useState(false);
	const dur = durationMins(ev.start_time, ev.end_time);
	const scoreClass =
		ev.score >= 0.8 ? 'text-accent' : ev.score >= 0.5 ? 'text-caution' : 'text-fg-muted';

	useEffect(() => {
		setBirdInfo(null);
		setInfoLoading(true);
		let active = true;
		api
			.speciesInfo(ev.species, language)
			.then(r => {
				if (active && r.ok) setBirdInfo(r.info);
			})
			.catch(() => {})
			.finally(() => {
				if (active) setInfoLoading(false);
			});
		return () => {
			active = false;
		};
	}, [ev.species, language]);

	useEffect(() => {
		const h = (e: KeyboardEvent) => {
			if (e.key === 'Escape') onClose();
		};
		window.addEventListener('keydown', h);
		document.body.style.overflow = 'hidden';
		return () => {
			window.removeEventListener('keydown', h);
			document.body.style.overflow = '';
		};
	}, [onClose]);

	function handleDeleted() {
		onDeleted?.(ev.id);
		onClose();
	}

	const hasAudio = ev.source === 'audio';

	return (
		<>
			<div
				onClick={onClose}
				className="fixed inset-0 z-1000 flex items-center justify-center p-4 md:p-6 bg-black/70 backdrop-blur-sm"
			>
				<div
					onClick={e => e.stopPropagation()}
					className="w-full max-w-200 max-h-200 bg-panel rounded-lg drop-shadow-lg overflow-hidden flex flex-col"
					style={{ animation: 'modalIn .22s ease' }}
				>
					{/* Header */}
					<div className="px-5 pt-4 pb-4 border-b border-rim flex items-center justify-between shrink-0">
						<div className="flex items-center gap-4">
							<span className="font-display text-2xl font-semibold text-fg">{ev.species}</span>
							{birdInfo && birdInfo.latin_name && (
								<a
									href={`https://www.google.com/search?hl=${language}&q=${encodeURIComponent(birdInfo.latin_name)}`}
									target="_blank"
									rel="noopener noreferrer"
									className="btn bg-accent/70 text-white py-1 px-2 rounded-md border-accent border hover:bg-accent transition-colors"
								>
									<FaGoogle />
								</a>
							)}
						</div>
						<button
							aria-label={t('Close')}
							onClick={onClose}
							className="w-7 h-7 rounded-full border border-rim-2 bg-panel-2 cursor-pointer flex items-center justify-center text-base text-fg-muted hover:bg-panel-3 transition-colors shrink-0"
						>
							✕
						</button>
					</div>

					{/* Body */}
					<div className="flex flex-col md:flex-row overflow-hidden min-h-0 flex-1">
						{/* Media */}
						<div className="p-4 md:border-r border-rim overflow-y-auto md:flex-1">
							<div className="flex gap-1 bg-panel-2 rounded-lg p-1 w-fit mb-2 w-full">
								{ev.has_snapshot && (
									<button
										aria-label={t('Snapshot')}
										onClick={() => setTab('snapshot')}
										className={`flex-1 flex justify-center px-4 py-3 rounded-md text-lg font-semibold border-none cursor-pointer transition-all ${tab === 'snapshot' ? 'bg-panel text-accent drop-shadow-sm' : 'bg-transparent text-fg-muted'}`}
									>
										<TbPhoto />
									</button>
								)}
								{ev.has_clip && !hasAudio && (
									<button
										aria-label={t('Video')}
										onClick={() => setTab('video')}
										className={`flex-1 flex justify-center px-4 py-3 rounded-md text-lg font-semibold border-none cursor-pointer transition-all ${tab === 'video' ? 'bg-panel text-accent drop-shadow-sm' : 'bg-transparent text-fg-muted'}`}
									>
										<TbVideo />
									</button>
								)}
								{hasAudio && (
									<button
										aria-label={t('Audio')}
										onClick={() => setTab('audio')}
										className={`flex-1 flex justify-center px-4 py-3 rounded-md text-lg font-semibold border-none cursor-pointer transition-all ${tab === 'audio' ? 'bg-panel text-accent drop-shadow-sm' : 'bg-transparent text-fg-muted'}`}
									>
										<TbMicrophoneFilled />
									</button>
								)}

								{/* AI species info */}
								{infoLoading && (
									<div className="flex-1 px-4 py-3 text-sm text-fg-muted opacity-50">
										<div className="w-4 h-4 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
									</div>
								)}
								{!infoLoading && birdInfo && (
									<button
										aria-label={t('Species information')}
										onClick={() => setTab('info')}
										className={`flex-1 flex justify-center px-4 py-3 rounded-md text-lg font-semibold border-none cursor-pointer transition-all ${tab === 'info' ? 'bg-panel text-accent drop-shadow-sm fill-accent' : 'bg-transparent text-fg-muted'}`}
									>
										<TbInfoHexagonFilled />
									</button>
								)}
							</div>

							{tab === 'snapshot' && <SnapshotView ev={ev} />}
							{tab === 'audio' && <AudioView ev={ev} />}
							{ev.has_clip && tab === 'video' && <VideoPlayer ev={ev} />}
							{birdInfo && tab === 'info' && (
								<>
									<div className="flex flex-col gap-2 pt-1">
										{Object.entries(INFO_LABELS).map(([key, label]) =>
											birdInfo[key] ? (
												<div key={key} className="flex flex-col gap-1">
													<span className="text-xs font-semibold tracking-wider text-fg-muted uppercase">
														{label}
													</span>
													<span className="text-sm text-fg leading-snug">{birdInfo[key]}</span>
												</div>
											) : null
										)}
										{birdInfo.fun_fact && (
											<div className="bg-accent/10 border border-accent/20 rounded-lg px-3 py-2">
												<div className="text-xs font-semibold tracking-wider text-accent uppercase mb-1">
													{t('Did you know?')}
												</div>
												<p className="text-sm text-fg leading-relaxed">{birdInfo.fun_fact}</p>
											</div>
										)}
									</div>
								</>
							)}

							{tab !== 'info' && (
								<div className="flex gap-3 mt-3">
									{ev.has_snapshot && (
										<a
											href={api.snapshotUrl(ev.id)}
											target="_blank"
											rel="noopener noreferrer"
											download={`birdie_${ev.species.toLowerCase().replace(' ', '-')}_${fmtDate(ev.start_time, locale)}.jpg`}
											className="flex items-center gap-2  text-sm px-4 py-2 rounded-lg border border-accent transition-colors text-accent bg-accent-lt hover:bg-accent hover:text-white"
										>
											<TbPhoto /> {t('Download photo')}
										</a>
									)}
									{ev.has_clip && !hasAudio && (
										<a
											href={api.clipUrl(ev.id)}
											target="_blank"
											rel="noopener noreferrer"
											download={`birdie_${ev.species.toLowerCase().replace(' ', '-')}_${fmtDate(ev.start_time, locale)}.mp4`}
											className="flex items-center gap-2 text-sm px-4 py-2 rounded-lg border border-caution transition-colors text-caution bg-caution-lt hover:bg-caution hover:text-white"
										>
											<TbVideo /> {t('Download video')}
										</a>
									)}
									{ev.has_clip && hasAudio && (
										<a
											href={api.audioUrl(ev.id)}
											target="_blank"
											rel="noopener noreferrer"
											download={`birdie_${ev.species.toLowerCase().replace(' ', '-')}_${fmtDate(ev.start_time, locale)}.wav`}
											className="flex items-center gap-2 text-sm px-4 py-2 rounded-lg border border-caution transition-colors text-caution bg-caution-lt hover:bg-caution hover:text-white"
										>
											<TbMicrophoneFilled /> {t('Download audio')}
										</a>
									)}
								</div>
							)}
						</div>

						{/* Details */}
						<div
							className={`p-4 overflow-y-auto flex-col gap-4 border-t md:border-t-0 border-rim md:max-w-54 w-full ${tab === 'info' ? 'hidden md:flex' : 'flex'}`}
						>
							<div className="grid grid-cols-2 gap-4 md:flex md:flex-col">
								<div className="bg-panel-2 rounded-lg px-4 py-3 text-center">
									<div className="text-xs font-semibold tracking-widest text-fg-muted mb-1">
										{t('CONFIDENCE')}
									</div>
									<div className={`font-display text-3xl font-bold leading-none ${scoreClass}`}>
										{Math.round(ev.score * 100)}%
									</div>
								</div>
								{[
									{
										label: t('Duration'),
										val: dur !== null ? `${dur.toLocaleString(locale)} min` : '—',
									},
									{ label: t('Date'), val: fmtDate(ev.start_time, locale) },
									{ label: t('Time'), val: fmtTime(ev.start_time, locale) },
									ev.temp != null
										? {
												label: t('Temperature'),
												val: `${ev.temp.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} °C`,
											}
										: null,
									ev.humidity != null
										? { label: t('Humidity'), val: `${ev.humidity.toFixed(0)} %` }
										: null,
								]
									.filter(Boolean)
									.map(row => (
										<div key={row!.label} className="flex flex-col gap-1 border-b border-rim pb-3">
											<span className="text-xs font-semibold tracking-wider text-fg-muted uppercase">
												{row!.label}
											</span>
											<span className="text-sm font-medium text-fg">{row!.val}</span>
										</div>
									))}
							</div>
							<button
								onClick={async () => {
									if (onDelete) {
										setDelLoading(true);
										try {
											await onDelete(ev.id);
										} finally {
											setDelLoading(false);
										}
									} else {
										setDelMode(true);
									}
								}}
								disabled={delLoading}
								className="flex gap-2 px-3 items-center justify-center py-2 rounded-lg text-xs font-semibold text-alert border border-alert/40 bg-alert-lt hover:bg-alert hover:text-white transition-colors cursor-pointer disabled:opacity-50"
							>
								<FaTrash /> {delLoading ? t('Deleting…') : t('Delete record')}
							</button>
						</div>
					</div>
				</div>
			</div>

			{delMode && (
				<DeleteModal id={ev.id} onDeleted={handleDeleted} onCancel={() => setDelMode(false)} />
			)}
		</>
	);
}
