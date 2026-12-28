import { useI18n } from '../lib/i18n';
import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Sighting, Config } from '../types';
import { api } from '../lib/api';
import { durationMins } from '../lib/species';
import Chip from '../components/Chip';
import TLCard from '../components/TLCard';
import SpeciesDropdown from '../components/SpeciesDropdown';
import DeleteModal from '../components/DeleteModal';
import { FaTrash } from 'react-icons/fa';

interface Props {
	onEventClick: (e: Sighting) => void;
	deletedId?: string | null;
	config?: Config | null;
}

const PAGE_SIZE = 50;
const VALID_SOURCES = ['all', 'video', 'audio'] as const;
const VALID_SORTS = ['time', 'score', 'alpha', 'duration'] as const;

export default function SightingsTab({ onEventClick, deletedId, config }: Props) {
	const { t, counts, locale } = useI18n();
	const TIME_PERIODS = [
		{ id: 'today', label: t('Today'), days: 1 },
		{ id: '7d', label: t('7 days'), days: 7 },
		{ id: '30d', label: t('30 days'), days: 30 },
		{ id: 'all', label: t('All'), days: 0 },
	];
	const [searchParams, setSearchParams] = useSearchParams();

	// ── Filter state derived from URL ──────────────────────────────────
	const period = TIME_PERIODS.find(p => p.id === searchParams.get('period'))?.id ?? 'today';
	const speciesRaw = searchParams.get('species') ?? '';
	const speciesSel = new Set(speciesRaw ? speciesRaw.split(',').filter(Boolean) : []);
	const excludeMode = searchParams.get('exclude') === '1';
	const sourceFilter: 'all' | 'video' | 'audio' =
		VALID_SOURCES.find(s => s === searchParams.get('source')) ?? 'video';
	const minScore = searchParams.has('score') ? Number(searchParams.get('score')) : 50;
	const minObsCount = searchParams.has('obs') ? Number(searchParams.get('obs')) : 1;
	const sort: 'time' | 'score' | 'alpha' | 'duration' =
		VALID_SORTS.find(s => s === searchParams.get('sort')) ?? 'time';
	const showBird = searchParams.get('bird') === '1';

	// ── Local-only state ───────────────────────────────────────────────
	const [allEvents, setAllEvents] = useState<Sighting[]>([]);
	const [loading, setLoading] = useState(false);
	const [minScoreInitialized, setMinScoreInitialized] = useState(false);
	const [currentPage, setCurrentPage] = useState(1);
	const [selecting, setSelecting] = useState(false);
	const [selectedIds, setSelectedIds] = useState(new Set<string>());
	const [bulkDelMode, setBulkDelMode] = useState(false);

	// ── URL filter helper ──────────────────────────────────────────────
	// Pass null to remove a param (restore default). resetPage=false for silent updates.
	const setFilter = useCallback(
		(updates: Record<string, string | null>, resetPage = true) => {
			setSearchParams(
				prev => {
					const next = new URLSearchParams(prev);
					for (const [k, v] of Object.entries(updates)) {
						if (v === null || v === '') next.delete(k);
						else next.set(k, v);
					}
					return next;
				},
				{ replace: true }
			);
			if (resetPage) setCurrentPage(1);
		},
		[setSearchParams]
	);

	// ── Data loading ───────────────────────────────────────────────────
	const selectedPeriod = TIME_PERIODS.find(p => p.id === period) ?? TIME_PERIODS[0];

	const load = useCallback(() => {
		setLoading(true);
		api
			.events({ days: selectedPeriod.days, limit: 5000 })
			.then(setAllEvents)
			.catch(console.error)
			.finally(() => setLoading(false));
	}, [selectedPeriod.days]);

	useEffect(() => {
		load();
		setCurrentPage(1);
	}, [load]);

	// ── Initialize minScore from config (only if not already in URL) ──
	useEffect(() => {
		if (!minScoreInitialized && config?.minConfidence != null && !searchParams.has('score')) {
			setFilter({ score: String(config.minConfidence) }, false);
			setMinScoreInitialized(true);
		}
	}, [config, minScoreInitialized, searchParams, setFilter]);

	// ── Externally deleted sighting (from EventModal) ─────────────────
	useEffect(() => {
		if (deletedId) setAllEvents(prev => prev.filter(e => e.id !== deletedId));
	}, [deletedId]);

	// ── Selection helpers ──────────────────────────────────────────────
	function exitSelectMode() {
		setSelecting(false);
		setSelectedIds(new Set());
	}

	function toggleSelect(id: string) {
		setSelectedIds(prev => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	function toggleSelectAll() {
		if (paginated.every(s => selectedIds.has(s.id))) {
			setSelectedIds(new Set());
		} else {
			setSelectedIds(new Set(paginated.map(s => s.id)));
		}
	}

	function handleBulkDeleted() {
		setAllEvents(prev => prev.filter(e => !selectedIds.has(e.id)));
		exitSelectMode();
		setBulkDelMode(false);
	}

	// ── Filter + sort ──────────────────────────────────────────────────
	const speciesCountMap: Record<string, number> = {};
	for (const s of allEvents) {
		if (!showBird && s.species === 'Bird') continue;
		if (sourceFilter === 'audio' && s.source !== 'audio') continue;
		if (sourceFilter === 'video' && s.source === 'audio') continue;
		speciesCountMap[s.species] = (speciesCountMap[s.species] ?? 0) + 1;
	}

	let list = allEvents.filter(s => {
		if (!showBird && s.species === 'Bird') return false;
		if (
			speciesSel.size > 0 &&
			(excludeMode ? speciesSel.has(s.species) : !speciesSel.has(s.species))
		)
			return false;
		if (sourceFilter === 'audio' && s.source !== 'audio') return false;
		if (sourceFilter === 'video' && s.source === 'audio') return false;
		if (minObsCount > 1 && (speciesCountMap[s.species] ?? 0) < minObsCount) return false;
		return s.score >= minScore / 100;
	});
	if (sort === 'score') list = [...list].sort((a, b) => b.score - a.score);
	if (sort === 'alpha') list = [...list].sort((a, b) => a.species.localeCompare(b.species, locale));
	if (sort === 'duration')
		list = [...list].sort((a, b) => {
			const da = durationMins(a.start_time, a.end_time) ?? 0;
			const db = durationMins(b.start_time, b.end_time) ?? 0;
			return db - da;
		});

	const pageCount = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
	const paginated = list.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
	const allPageSel = paginated.length > 0 && paginated.every(s => selectedIds.has(s.id));

	return (
		<div className="flex flex-col gap-3">
			{/* Filter bar */}
			<div className="bg-panel border border-rim rounded-xl px-4 py-3 flex flex-col gap-3 shrink-0">
				{/* When + Tipas + Kiek */}
				<div className="flex items-center gap-4 md:gap-10 flex-wrap">
					<div className="flex items-center gap-4">
						<span className="text-xs font-semibold text-fg-muted tracking-wider w-10 uppercase">
							{t('When')}
						</span>
						<div className="flex gap-2 flex-wrap">
							{TIME_PERIODS.map(p => (
								<Chip
									key={p.id}
									active={period === p.id}
									onClick={() => setFilter({ period: p.id === 'today' ? null : p.id })}
								>
									{p.label}
								</Chip>
							))}
						</div>
					</div>
					<div className="flex items-center gap-2 flex-wrap">
						<span className="text-xs font-semibold text-fg-muted tracking-wider w-10 uppercase">
							{t('Type')}
						</span>
						<div className="flex gap-2 flex-wrap">
							{(
								[
									{ id: 'all', label: t('All') },
									{ id: 'video', label: t('Video') },
									{ id: 'audio', label: t('Audio') },
								] as const
							).map(opt => (
								<Chip
									key={opt.id}
									active={sourceFilter === opt.id}
									onClick={() =>
										setFilter({
											source: opt.id === 'all' ? null : opt.id,
											species: null,
										})
									}
								>
									{opt.label}
								</Chip>
							))}
						</div>
					</div>
				</div>
				<div className="h-px bg-rim" />
				{/* Kas + sort */}
				<div className="flex items-center gap-3 flex-wrap">
					<div className="flex flex-col md:flex-row items-start md:items-center gap-4 md:gap-8 w-full md:w-auto">
						<div className="flex items-center gap-2 w-full md:w-auto">
							<span className="text-xs font-semibold text-fg-muted tracking-wider w-10 uppercase">
								{t('Species')}
							</span>
							<button
								type="button"
								onClick={() => setFilter({ exclude: excludeMode ? null : '1', species: null })}
								title={
									excludeMode ? t('Showing only selected species') : t('Hiding selected species')
								}
								className={`text-xs px-2 py-1 rounded-md border transition-colors shrink-0 ${excludeMode ? 'bg-red-500/20 border-red-500/40 text-red-400' : 'bg-panel-2 border-rim-2 text-fg-muted'}`}
							>
								{excludeMode ? '−' : '+'}
							</button>
							<SpeciesDropdown
								selected={speciesSel}
								onChange={s => setFilter({ species: [...s].join(',') || null })}
								allSightings={allEvents.filter(s =>
									sourceFilter === 'all'
										? true
										: sourceFilter === 'audio'
											? s.source === 'audio'
											: s.source !== 'audio'
								)}
								showBird={showBird}
							/>
						</div>
						<label className="flex items-center gap-2 cursor-pointer select-none">
							<input
								type="checkbox"
								checked={showBird}
								onChange={e => setFilter({ bird: e.target.checked ? '1' : null })}
								className="accent-accent"
							/>
							<span className="text-xs text-fg-muted whitespace-nowrap">
								{t('Show unidentified birds')}
							</span>
						</label>
					</div>
					<div className="flex justify-between md:justify-end items-center gap-8 w-full md:w-auto md:ml-auto flex-wrap">
						<div className="flex flex-1 items-center gap-2">
							<span className="text-xs text-fg-muted whitespace-nowrap">≥{minScore}%</span>
							<input
								type="range"
								min={config?.minConfidence ?? 0}
								max={100}
								step={5}
								value={minScore}
								onChange={e => setFilter({ score: e.target.value })}
								className="w-full md:w-20 accent-accent"
							/>
						</div>
						<select
							value={sort}
							onChange={e => setFilter({ sort: e.target.value === 'time' ? null : e.target.value })}
							className="bg-panel-2 border border-rim-2 rounded-lg px-3 py-2 text-sm text-fg outline-none cursor-pointer"
						>
							<option value="time">{t('Most recent')}</option>
							<option value="score">{t('Highest confidence')}</option>
							<option value="alpha">A → Z</option>
							<option value="duration">{t('Longest visit')}</option>
						</select>
					</div>
				</div>
			</div>

			{/* Count + select toggle */}
			<div className="flex items-center justify-between px-1">
				<span className="text-xs text-fg-muted">
					{loading ? t('Loading…') : counts.results(list.length)}
				</span>
				{!loading &&
					list.length > 0 &&
					(selecting ? (
						<div className="flex items-center gap-4">
							<button
								onClick={toggleSelectAll}
								className="text-xs text-fg-muted hover:text-fg cursor-pointer transition-colors"
							>
								{allPageSel ? t('Deselect all') : t('Select all')}
							</button>
							<button
								onClick={exitSelectMode}
								className="text-xs text-fg-muted hover:text-fg cursor-pointer transition-colors"
							>
								{t('Cancel')}
							</button>
						</div>
					) : (
						<button
							onClick={() => setSelecting(true)}
							className="text-xs text-fg-muted hover:text-fg cursor-pointer transition-colors"
						>
							{t('Select')}
						</button>
					))}
			</div>

			{/* Card list */}
			{loading ? (
				<div className="text-center py-16 text-fg-muted text-sm">{t('Loading sightings…')}</div>
			) : paginated.length === 0 ? (
				<div className="text-center py-16 text-fg-muted text-sm">
					{t('No sightings match these filters.')}
				</div>
			) : (
				<div className="flex flex-col gap-2 pb-4">
					{paginated.map(s => (
						<TLCard
							key={s.id}
							s={s}
							onSelect={onEventClick}
							selectable={selecting}
							selected={selectedIds.has(s.id)}
							onToggleSelect={toggleSelect}
						/>
					))}
				</div>
			)}

			{/* Pagination */}
			{pageCount > 1 && (
				<div className="flex items-center justify-between gap-1 py-2 relative">
					<button
						disabled={currentPage === 1}
						onClick={() => setCurrentPage(p => p - 1)}
						className="z-5 px-3 py-2 text-sm border border-rim-2 rounded-lg bg-transparent text-fg-mid cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-panel-2 transition-colors"
					>
						{t('← Previous')}
					</button>
					<span className="text-sm text-fg-muted px-2 absolute w-full text-center z-0">
						{currentPage} / {pageCount}
					</span>
					<button
						disabled={currentPage === pageCount}
						onClick={() => setCurrentPage(p => p + 1)}
						className="z-5 px-3 py-2 text-sm border border-rim-2 rounded-lg bg-transparent text-fg-mid cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:bg-panel-2 transition-colors"
					>
						{t('Next →')}
					</button>
				</div>
			)}

			{/* Bulk delete floating toolbar */}
			{selecting && selectedIds.size > 0 && (
				<div className="w-2/3 fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-panel border border-rim-2 rounded-2xl px-5 py-3 drop-shadow-xl justify-between">
					<span className="text-sm font-medium text-fg">
						{selectedIds.size} {t('selected')}
					</span>
					<button
						onClick={() => setBulkDelMode(true)}
						className="flex items-center gap-2 px-4 py-2 bg-alert text-white text-sm font-semibold rounded-xl cursor-pointer hover:opacity-90 transition-opacity border-none"
					>
						<FaTrash className="text-xs" />
						{t('Delete')}
					</button>
				</div>
			)}

			{bulkDelMode && (
				<DeleteModal
					ids={[...selectedIds]}
					onDeleted={handleBulkDeleted}
					onCancel={() => setBulkDelMode(false)}
				/>
			)}
		</div>
	);
}
