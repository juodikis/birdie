import { useI18n } from '../lib/i18n';
import { useState, useRef } from 'react';
import { api } from '../lib/api';
import { FaVideo } from 'react-icons/fa';

interface Props {
	camera: string;
}

export default function CameraView({ camera }: Props) {
	const { t } = useI18n();
	const [streaming, setStreaming] = useState(false);
	const [imgError, setImgError] = useState(false);
	const imgRef = useRef<HTMLImageElement>(null);

	function connectStream() {
		if (!camera || !imgRef.current) return;
		setImgError(false);
		imgRef.current.src = api.streamUrl(camera);
		setStreaming(true);
	}
	function disconnectStream() {
		if (imgRef.current) imgRef.current.src = '';
		setStreaming(false);
	}

	return (
		<div className="bg-panel border border-rim rounded-xl overflow-hidden dropshadow-md">
			<div className="relative aspect-video">
				<div className="absolute inset-0 bg-nav" />
				<img
					ref={imgRef}
					alt={t('Camera feed')}
					className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${streaming && !imgError ? 'opacity-100' : 'opacity-0'}`}
					onError={() => {
						setImgError(true);
						setStreaming(false);
					}}
				/>
				{(!streaming || imgError) && (
					<div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white/50">
						<FaVideo className="text-4xl" />
						<p className="text-sm text-center px-4">
							{imgError
								? t('Can’t load the stream. Check the Frigate URL.')
								: camera
									? t('Select Connect to start watching.')
									: t('No camera configured')}
						</p>
					</div>
				)}
				<div className="absolute top-3 left-4 flex gap-2">
					{streaming && !imgError && (
						<div className="flex items-center gap-2 rounded-md px-3 py-1 bg-black/50">
							<div className="w-2 h-2 rounded-full bg-red-500 animate-blink" />
							<span className="text-xs font-extrabold text-white tracking-widest">REC</span>
						</div>
					)}
				</div>
				<div className="absolute bottom-0 left-0 right-0 flex justify-end px-4 pb-3 pt-6 bg-cam-fade">
					<button
						onClick={streaming ? disconnectStream : connectStream}
						disabled={!camera}
						className={`px-4 py-2 rounded-lg text-sm font-semibold text-white border-none transition-colors ${
							!camera
								? 'opacity-50 cursor-not-allowed bg-accent'
								: streaming
									? 'cursor-pointer bg-white/15 backdrop-blur-sm'
									: 'cursor-pointer bg-accent hover:opacity-90'
						}`}
					>
						{streaming ? t('Disconnect') : t('Connect')}
					</button>
				</div>
			</div>
		</div>
	);
}
