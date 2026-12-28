interface Props {
	active: boolean;
	onClick: () => void;
	children: React.ReactNode;
}

export default function Chip({ active, onClick, children }: Props) {
	return (
		<button
			onClick={onClick}
			className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer border transition-all duration-150 ${
				active
					? 'bg-fg text-panel border-fg'
					: 'bg-transparent text-fg-muted border-rim-2 hover:border-fg-muted'
			}`}
		>
			{children}
		</button>
	);
}
