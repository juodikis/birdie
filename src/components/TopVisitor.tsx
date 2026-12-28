import { useI18n } from '../lib/i18n';
import { useState, useEffect } from 'react';
import { api } from '../lib/api';
import BirdIcon from './BirdIcon.tsx';

interface Props {
	species: string;
	count: number;
}

export default function TopVisitor({ species, count }: Props) {
	const { t, counts } = useI18n();
	const [photoUrl, setPhotoUrl] = useState<string | null>(null);
	const [imgLoading, setImgLoading] = useState(true);

	useEffect(() => {
		setPhotoUrl(null);
		setImgLoading(true);
		api
			.speciesPhoto(species)
			.then(d => setPhotoUrl(d.ok ? d.photoUrl : null))
			.catch(() => setPhotoUrl(null));
	}, [species]);

	return (
		<div className="relative bg-panel border border-rim rounded-xl overflow-hidden shrink-0 flex flex-row items-stretch col-span-3">
			{/* Photo */}
			<div className="relative w-24 shrink-0 bg-panel-2 overflow-hidden">
				{photoUrl ? (
					<>
						<img
							src={photoUrl}
							alt={species}
							className={`w-full h-full object-cover transition-opacity duration-300 ${imgLoading ? 'opacity-0' : 'opacity-100'}`}
							onLoad={() => setImgLoading(false)}
							onError={() => {
								setImgLoading(false);
								setPhotoUrl(null);
							}}
						/>
						{imgLoading && (
							<div className="absolute inset-0 flex items-center justify-center">
								<div className="w-4 h-4 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
							</div>
						)}
					</>
				) : (
					<div className="w-full h-full flex items-center justify-center opacity-20">
						<BirdIcon size={36} color="text-accent" />
					</div>
				)}
			</div>

			{/* Text */}
			<div className="flex flex-col justify-center p-4 min-w-0 gap-1 bottom-0 md:bottom-auto w-full">
				<div className="text-xs text-fg-muted uppercase tracking-wider font-semibold">
					{t('Top visitor today')}
				</div>
				<div className="font-display font-semibold text-fg text-base leading-tight truncate">
					{species}
				</div>
				<div className="text-xs text-fg-muted">{counts.visits(count)}</div>
			</div>
		</div>
	);
}
