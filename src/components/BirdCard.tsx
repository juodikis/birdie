import { useI18n } from '../lib/i18n';
import type { SpeciesSummary } from '../types';
import { api } from '../lib/api';
import { fmtDate, fmtScore } from '../lib/formatters';

interface Props {
	bird: SpeciesSummary;
	onCardClick: (species: string) => void;
}

export default function BirdCard({ bird, onCardClick }: Props) {
	const { locale } = useI18n();
	return (
		<button
			onClick={() => onCardClick(bird.species)}
			className="group relative rounded-xl overflow-hidden bg-zinc-900 border border-zinc-800 hover:border-emerald-500/40 transition-all duration-200 hover:scale-105 hover:shadow-xl hover:shadow-black/40 text-left w-full"
		>
			{/* Photo */}
			<div className="aspect-[4/3] bg-zinc-950 overflow-hidden">
				{bird.example_id ? (
					<img
						src={api.snapshotUrl(bird.example_id)}
						alt={bird.species}
						className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
						loading="lazy"
					/>
				) : (
					<div className="w-full h-full flex items-center justify-center text-5xl text-zinc-800 select-none">
						🐦
					</div>
				)}
			</div>

			{/* Gradient overlay */}
			<div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />

			{/* Top badges */}
			<div className="absolute top-2 inset-x-2 flex items-start justify-between gap-1">
				<span className="text-xs font-medium px-2 py-1 bg-emerald-500/20 text-emerald-300 backdrop-blur-sm rounded-full ring-1 ring-emerald-500/20">
					{fmtScore(bird.best_score)}
				</span>
				<span className="text-xs font-bold px-2 py-1 bg-black/50 text-zinc-200 backdrop-blur-sm rounded-full">
					×{bird.count}
				</span>
			</div>

			{/* Bottom info */}
			<div className="absolute bottom-0 left-0 right-0 p-3">
				<p className="font-semibold text-white text-sm leading-snug line-clamp-1">{bird.species}</p>
				<p className="text-zinc-400 text-xs mt-1">{fmtDate(bird.last_seen, locale)}</p>
			</div>
		</button>
	);
}
