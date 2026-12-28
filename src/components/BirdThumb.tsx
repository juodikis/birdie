import BirdIcon from './BirdIcon.tsx';

export default function BirdThumb({
	species: _species,
	size = 12,
}: {
	species: string;
	size?: number;
}) {
	return (
		<div
			className={`flex items-center justify-center overflow-hidden shrink-0 aspect-video rounded-xl bg-purple-100 border border-purple-300 h-${size}`}
		>
			<BirdIcon inverted color="text-accent" size={36} />
		</div>
	);
}
