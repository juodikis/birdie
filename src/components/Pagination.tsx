import { useI18n } from '../lib/i18n';
import { Fragment } from 'react';

interface Props {
	page: number;
	pageCount: number;
	onPage: (p: number) => void;
}

export default function Pagination({ page, pageCount, onPage }: Props) {
	const { t } = useI18n();
	if (pageCount <= 1) return null;

	// Build page numbers with ellipsis gaps
	const pages: (number | null)[] = [];
	for (let i = 1; i <= pageCount; i++) {
		if (i === 1 || i === pageCount || Math.abs(i - page) <= 2) {
			pages.push(i);
		} else if (pages[pages.length - 1] !== null) {
			pages.push(null); // gap marker
		}
	}

	return (
		<div className="flex items-center justify-center gap-1 pt-2">
			<button
				onClick={() => onPage(page - 1)}
				disabled={page === 1}
				className="px-3 py-2 text-sm text-zinc-400 hover:text-zinc-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
			>
				{t('← Back')}
			</button>

			{pages.map((p, i) => (
				<Fragment key={i}>
					{p === null ? (
						<span className="px-1 text-zinc-600 text-sm select-none">…</span>
					) : (
						<button
							onClick={() => onPage(p)}
							className={`w-9 h-9 text-sm rounded-lg transition-colors ${
								p === page
									? 'bg-emerald-600 text-white font-semibold'
									: 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
							}`}
						>
							{p}
						</button>
					)}
				</Fragment>
			))}

			<button
				onClick={() => onPage(page + 1)}
				disabled={page === pageCount}
				className="px-3 py-2 text-sm text-zinc-400 hover:text-zinc-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
			>
				{t('Next →')}
			</button>
		</div>
	);
}
