interface Props {
	size?: number;
	inverted?: boolean;
	color?: string;
}

export default function BirdIcon({ size = 16, color = 'text-white', inverted = false }: Props) {
	return (
		<svg width={size} height={size} viewBox="0 0 18 18" className={color}>
			<ellipse
				cx="8"
				cy="11"
				rx="5"
				ry="4"
				fill="currentColor"
				className={inverted ? 'opacity-55' : 'opacity-60'}
			/>
			<circle
				cx="13"
				cy="7"
				r="4"
				fill="currentColor"
				className={inverted ? 'opacity-70' : 'opacity-90'}
			/>
			<ellipse
				cx="3"
				cy="12"
				rx="2.5"
				ry="1.5"
				fill="currentColor"
				className={inverted ? 'opacity-45' : 'opacity-80'}
				transform="rotate(-20 3 12)"
			/>
		</svg>
	);
}
