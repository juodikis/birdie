import { useI18n } from '../lib/i18n';
import { useState, useEffect, useRef } from 'react';
import type { Sighting } from '../types';

import { FaAngleDown, FaAngleUp } from 'react-icons/fa';

interface Props {
	selected: Set<string>;
	onChange: (s: Set<string>) => void;
	allSightings: Sighting[];
	showBird?: boolean;
}

export default function SpeciesDropdown({ selected, onChange, allSightings, showBird }: Props) {
	const { t, counts, locale } = useI18n();
	const [open, setOpen] = useState(false);
	const [q, setQ] = useState('');
	const ref = useRef<HTMLDivElement>(null);

	// Count sightings per species from the already period+source-filtered allSightings
	const countMap: Record<string, number> = {};
	for (const s of allSightings) {
		if (!showBird && s.species.toLowerCase() === 'bird') continue;
		countMap[s.species] = (countMap[s.species] ?? 0) + 1;
	}

	const names = Object.keys(countMap).sort((a, b) => {
		const diff = (countMap[b] ?? 0) - (countMap[a] ?? 0);
		return diff !== 0 ? diff : a.localeCompare(b, locale);
	});
	const filtered = names.filter(n => n.toLowerCase().includes(q.toLowerCase()));

	useEffect(() => {
		const h = (e: MouseEvent) => {
			if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
		};
		document.addEventListener('mousedown', h);
		return () => document.removeEventListener('mousedown', h);
	}, []);

	const label =
		selected.size === 0
			? t('All species')
			: selected.size === 1
				? [...selected][0]
				: counts.species(selected.size);
	const toggle = (n: string) => {
		const s = new Set(selected);
		if (s.has(n)) s.delete(n);
		else s.add(n);
		onChange(s);
	};

	return (
		<div ref={ref} className="relative w-full md:w-auto">
			<button
				onClick={() => setOpen(o => !o)}
				className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium cursor-pointer bg-panel-2 border border-rim-2 text-fg whitespace-nowrap hover:border-fg-muted transition-colors justify-between w-full md:w-auto"
			>
				<span className="max-w-40 overflow-hidden text-ellipsis">{label}</span>
				{open ? (
					<FaAngleDown className="opacity-50 shrink-0" />
				) : (
					<FaAngleUp className="opacity-50 shrink-0" />
				)}
			</button>
			{open && (
				<div className="absolute top-10 left-0 w-75 bg-panel border border-rim-2 rounded-xl drop-shadow-lg z-100 overflow-hidden">
					<div className="px-3 py-2 border-b border-rim">
						<input
							value={q}
							onChange={e => setQ(e.target.value)}
							placeholder={t('Search species…')}
							className="w-full bg-panel-2 border border-rim rounded-md px-3 py-2 text-xs text-fg outline-none"
						/>
					</div>
					<div className="max-h-80 overflow-y-auto">
						{filtered.map(n => (
							<label
								key={n}
								className="flex items-center gap-3 px-3 py-3 cursor-pointer text-sm text-fg border-b border-rim hover:bg-panel-2 transition-colors"
							>
								<input
									type="checkbox"
									checked={selected.has(n)}
									onChange={() => toggle(n)}
									className="shrink-0 accent-accent"
								/>
								<span className="flex-1 truncate">{n}</span>
								<span className="shrink-0 text-xs text-fg-muted tabular-nums">{countMap[n]}</span>
							</label>
						))}
					</div>
					{selected.size > 0 && (
						<div className="px-3 py-4 border-t border-rim">
							<button
								onClick={() => onChange(new Set())}
								className="text-xs text-accent bg-transparent border-none cursor-pointer font-semibold"
							>
								{t('Clear selection')}
							</button>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
