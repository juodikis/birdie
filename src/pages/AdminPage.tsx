import { useI18n } from '../lib/i18n';
import LanguageSwitch from '../components/LanguageSwitch';
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import type { SpeciesExclusion, Sighting } from '../types';
import { fmtDatetime, fmtScore } from '../lib/formatters';
import { FaLock, FaChevronLeft, FaTrashAlt, FaBan } from 'react-icons/fa';
import EventModal from '../components/EventModal';

const PERIODS = [
	{ id: 'today', label: 'Today', days: 1 },
	{ id: '7d', label: '7 days', days: 7 },
	{ id: '30d', label: '30 days', days: 30 },
	{ id: 'all', label: 'All', days: 0 },
] as const;

export default function AdminPage() {
	const { t, counts, locale } = useI18n();
	const navigate = useNavigate();

	// ── Auth ──────────────────────────────────────────────────────────────
	const [passInput, setPassInput] = useState('');
	const [pass, setPass] = useState<string | null>(null);
	const [authError, setAuthError] = useState<'Incorrect password.' | 'Server error' | ''>('');
	const [authLoading, setAuthLoading] = useState(false);

	// ── Exclusions ────────────────────────────────────────────────────────
	const [exclusions, setExclusions] = useState<SpeciesExclusion[]>([]);
	const [allSpecies, setAllSpecies] = useState<string[]>([]);
	const [newSpecies, setNewSpecies] = useState('');
	const [newVideo, setNewVideo] = useState(true);
	const [newAudio, setNewAudio] = useState(true);
	const [exclLoading, setExclLoading] = useState(false);
	const [speciesSuggestions, setSpeciesSuggestions] = useState<string[]>([]);

	// ── Events ────────────────────────────────────────────────────────────
	const [events, setEvents] = useState<Sighting[]>([]);
	const [eventPeriod, setEventPeriod] = useState('today');
	const [eventsLoading, setEventsLoading] = useState(false);
	const [confirmId, setConfirmId] = useState<string | null>(null);
	const [eventSearch, setEventSearch] = useState('');
	const [filterNoSnapshot, setFilterNoSnapshot] = useState(false);
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const [bulkDeleting, setBulkDeleting] = useState(false);
	const [selectedEvent, setSelectedEvent] = useState<Sighting | null>(null);

	// ── Login ──────────────────────────────────────────────────────────────
	async function login() {
		setAuthLoading(true);
		setAuthError('');
		try {
			const r = await fetch('/api/admin/exclusions', {
				headers: { 'x-admin-pass': passInput },
			});
			if (r.status === 401) {
				setAuthError('Incorrect password.');
				return;
			}
			if (!r.ok) {
				setAuthError('Server error');
				return;
			}
			setPass(passInput);
			setPassInput('');
		} catch {
			setAuthError('Server error');
		} finally {
			setAuthLoading(false);
		}
	}

	function logout() {
		setPass(null);
		setPassInput('');
	}

	// ── Load data ─────────────────────────────────────────────────────────
	const loadExclusions = useCallback(async () => {
		if (!pass) return;
		setExclLoading(true);
		try {
			const list = await api.adminExclusions(pass);
			if (Array.isArray(list)) setExclusions(list);
		} finally {
			setExclLoading(false);
		}
	}, [pass]);

	const loadEvents = useCallback(async () => {
		if (!pass) return;
		const period = PERIODS.find(p => p.id === eventPeriod) ?? PERIODS[0];
		setEventsLoading(true);
		try {
			const list = await api.adminEvents(pass, period.days);
			if (Array.isArray(list)) setEvents(list);
		} finally {
			setEventsLoading(false);
		}
	}, [pass, eventPeriod]);

	useEffect(() => {
		if (!pass) return;
		loadExclusions();
		api.birds(0).then(sp => setAllSpecies(sp.map(s => s.species).sort()));
	}, [pass, loadExclusions]);

	useEffect(() => {
		loadEvents();
	}, [loadEvents]);

	// ── Exclusion actions ──────────────────────────────────────────────────
	async function addExclusion() {
		if (!pass || !newSpecies.trim()) return;
		await api.setExclusion(pass, newSpecies.trim(), newVideo, newAudio);
		setNewSpecies('');
		setSpeciesSuggestions([]);
		loadExclusions();
	}

	async function updateExclusion(species: string, video: boolean, audio: boolean) {
		if (!pass) return;
		if (!video && !audio) {
			// Both unchecked = remove exclusion
			await api.removeExclusion(pass, species);
		} else {
			await api.setExclusion(pass, species, video, audio);
		}
		loadExclusions();
	}

	async function removeExclusion(species: string) {
		if (!pass) return;
		await api.removeExclusion(pass, species);
		loadExclusions();
	}

	// ── Event actions ─────────────────────────────────────────────────────
	async function deleteEvent(id: string) {
		if (!pass) return;
		await api.adminDeleteSighting(pass, id);
		setEvents(prev => prev.filter(e => e.id !== id));
		setConfirmId(null);
	}

	// ── Species autocomplete ───────────────────────────────────────────────
	function onSpeciesInput(val: string) {
		setNewSpecies(val);
		if (val.length < 1) {
			setSpeciesSuggestions([]);
			return;
		}
		const matches = allSpecies
			.filter(s => s.toLowerCase().includes(val.toLowerCase()))
			.filter(s => !exclusions.some(e => e.species === s))
			.slice(0, 8);
		setSpeciesSuggestions(matches);
	}

	const filteredEvents = events.filter(e => {
		if (eventSearch && !e.species.toLowerCase().includes(eventSearch.toLowerCase())) return false;
		if (filterNoSnapshot && e.has_snapshot) return false;
		return true;
	});

	const allFilteredSelected =
		filteredEvents.length > 0 && filteredEvents.every(e => selectedIds.has(e.id));

	function toggleSelectAll() {
		if (allFilteredSelected) {
			setSelectedIds(prev => {
				const next = new Set(prev);
				filteredEvents.forEach(e => next.delete(e.id));
				return next;
			});
		} else {
			setSelectedIds(prev => {
				const next = new Set(prev);
				filteredEvents.forEach(e => next.add(e.id));
				return next;
			});
		}
	}

	function toggleSelect(id: string) {
		setSelectedIds(prev => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	async function bulkDelete() {
		if (!pass || selectedIds.size === 0) return;
		setBulkDeleting(true);
		try {
			await api.deleteMultiple([...selectedIds], pass);
			setEvents(prev => prev.filter(e => !selectedIds.has(e.id)));
			setSelectedIds(new Set());
		} finally {
			setBulkDeleting(false);
		}
	}

	// ── Login screen ──────────────────────────────────────────────────────
	if (!pass) {
		return (
			<div className="min-h-screen bg-canvas flex items-center justify-center p-4">
				<div className="bg-panel border border-rim rounded-2xl p-8 w-full max-w-sm shadow-xl">
					<div className="flex items-center gap-3 mb-6">
						<div className="w-9 h-9 rounded-xl bg-accent flex items-center text-white justify-center">
							<FaLock />
						</div>
						<div>
							<h1 className="font-display text-lg font-bold text-fg">Birdie</h1>
							<p className="text-xs text-fg-muted">{t('Admin dashboard')}</p>
						</div>
						<LanguageSwitch />
					</div>
					<div className="flex flex-col gap-3">
						<input
							type="password"
							value={passInput}
							onChange={e => setPassInput(e.target.value)}
							onKeyDown={e => e.key === 'Enter' && login()}
							placeholder={t('Password…')}
							className="w-full bg-panel-2 border border-rim-2 rounded-lg px-4 py-3 text-sm text-fg outline-none focus:border-accent transition-colors"
							autoFocus
						/>
						{authError && <p className="text-xs text-alert">{t(authError)}</p>}
						<button
							onClick={login}
							disabled={authLoading || !passInput}
							className="w-full bg-accent text-white font-semibold py-3 rounded-lg text-sm cursor-pointer hover:opacity-90 transition-opacity disabled:opacity-50"
						>
							{authLoading ? t('Checking…') : t('Sign in')}
						</button>
					</div>
				</div>
			</div>
		);
	}

	// ── Dashboard ─────────────────────────────────────────────────────────
	return (
		<div className="min-h-screen bg-canvas text-fg">
			{selectedEvent && (
				<EventModal
					event={selectedEvent}
					onClose={() => setSelectedEvent(null)}
					onDeleted={id => {
						setEvents(prev => prev.filter(e => e.id !== id));
						setSelectedEvent(null);
					}}
					onDelete={async id => {
						await api.adminDeleteSighting(pass!, id);
						setEvents(prev => prev.filter(e => e.id !== id));
						setSelectedEvent(null);
					}}
				/>
			)}
			{/* Header */}
			<div className="bg-panel border-b border-rim px-2 sm:px-4 md:px-8 py-4 flex items-center justify-between gap-2 sm:gap-4 flex-wrap">
				<div className="flex items-center gap-2 sm:gap-3">
					<button
						onClick={() => navigate('/')}
						className="text-fg-muted hover:text-fg transition-colors cursor-pointer"
						title={t('Back to Birdie')}
					>
						<FaChevronLeft className="w-4 h-4" />
					</button>
					<h1 className="font-display text-sm sm:text-lg font-bold text-fg">{t('Admin')}</h1>
					<LanguageSwitch />
				</div>
				<button
					onClick={logout}
					className="text-xs text-fg-muted hover:text-fg transition-colors cursor-pointer border border-rim-2 px-3 py-2 rounded-lg"
				>
					{t('Sign out')}
				</button>
			</div>

			<div className="max-w-4xl mx-auto px-4 md:px-8 py-6 flex flex-col gap-8">
				{/* ── Species Exclusions ── */}
				<section>
					<h2 className="font-display text-base font-semibold text-fg mb-1">
						{t('Species exclusions')}
					</h2>
					<p className="text-xs text-fg-muted mb-4">
						{t('Excluded species are hidden from sightings, statistics and the live feed.')}
					</p>

					{/* Add new exclusion */}
					<div className="bg-panel border border-rim rounded-xl p-4 mb-3">
						<p className="text-xs font-semibold text-fg-muted uppercase tracking-wider mb-3">
							{t('Add exclusion')}
						</p>
						<div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
							<div className="relative flex-1">
								<input
									value={newSpecies}
									onChange={e => onSpeciesInput(e.target.value)}
									placeholder={t('Species name…')}
									className="w-full bg-panel-2 border border-rim-2 rounded-lg px-3 py-3 text-sm text-fg outline-none focus:border-accent transition-colors"
								/>
								{speciesSuggestions.length > 0 && (
									<div className="absolute top-full left-0 right-0 mt-1 bg-panel border border-rim-2 rounded-xl shadow-xl z-50 overflow-hidden">
										{speciesSuggestions.map(s => (
											<button
												key={s}
												onClick={() => {
													setNewSpecies(s);
													setSpeciesSuggestions([]);
												}}
												className="w-full text-left px-3 py-3 text-sm text-fg hover:bg-panel-2 transition-colors border-b border-rim last:border-b-0"
											>
												{s}
											</button>
										))}
									</div>
								)}
							</div>
							<div className="flex items-center gap-4 shrink-0">
								<label className="flex items-center gap-2 cursor-pointer text-sm text-fg">
									<input
										type="checkbox"
										checked={newVideo}
										onChange={e => setNewVideo(e.target.checked)}
										className="accent-accent"
									/>
									{t('Video')}
								</label>
								<label className="flex items-center gap-2 cursor-pointer text-sm text-fg">
									<input
										type="checkbox"
										checked={newAudio}
										onChange={e => setNewAudio(e.target.checked)}
										className="accent-accent"
									/>
									{t('Audio')}
								</label>
								<button
									onClick={addExclusion}
									disabled={!newSpecies.trim() || (!newVideo && !newAudio)}
									className="px-4 py-3 bg-accent text-white text-sm font-semibold rounded-lg cursor-pointer hover:opacity-90 transition-opacity disabled:opacity-40"
								>
									{t('Add')}
								</button>
							</div>
						</div>
					</div>

					{/* Exclusions list */}
					{exclLoading ? (
						<p className="text-sm text-fg-muted text-center py-4">{t('Loading…')}</p>
					) : exclusions.length === 0 ? (
						<p className="text-sm text-fg-muted text-center py-4 bg-panel border border-rim rounded-xl">
							{t('No excluded species')}
						</p>
					) : (
						<div className="bg-panel border border-rim rounded-xl overflow-hidden">
							<div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-4 px-4 py-2 border-b border-rim bg-panel-2 text-xs font-semibold text-fg-muted uppercase tracking-wider">
								<span>{t('Species')}</span>
								<span className="text-center">{t('Video')}</span>
								<span className="text-center">{t('Audio')}</span>
								<span></span>
							</div>
							{exclusions.map(ex => (
								<div
									key={ex.species}
									className="grid grid-cols-[1fr_auto_auto_auto] gap-x-4 px-4 py-3 border-b border-rim last:border-b-0 items-center hover:bg-panel-2 transition-colors"
								>
									<span className="text-sm font-medium text-fg truncate">{ex.species}</span>
									<div className="flex justify-center">
										<input
											type="checkbox"
											checked={Boolean(ex.exclude_video)}
											onChange={e =>
												updateExclusion(ex.species, e.target.checked, Boolean(ex.exclude_audio))
											}
											className="accent-accent w-4 h-4 cursor-pointer"
										/>
									</div>
									<div className="flex justify-center">
										<input
											type="checkbox"
											checked={Boolean(ex.exclude_audio)}
											onChange={e =>
												updateExclusion(ex.species, Boolean(ex.exclude_video), e.target.checked)
											}
											className="accent-accent w-4 h-4 cursor-pointer"
										/>
									</div>
									<button
										onClick={() => removeExclusion(ex.species)}
										className="text-fg-muted hover:text-alert transition-colors cursor-pointer p-1"
										title={t('Remove exclusion')}
									>
										<FaTrashAlt className="w-4 h-4" />
									</button>
								</div>
							))}
						</div>
					)}
				</section>

				{/* ── Event Management ── */}
				<section>
					<h2 className="font-display text-base font-semibold text-fg mb-1">
						{t('Manage sightings')}
					</h2>
					<p className="text-xs text-fg-muted mb-4">
						{t('All sightings, including excluded species.')}
					</p>

					{/* Filters */}
					<div className="flex items-center gap-3 mb-3 flex-wrap">
						<div className="flex gap-2 flex-wrap">
							{PERIODS.map(p => (
								<button
									key={p.id}
									onClick={() => {
										setEventPeriod(p.id);
										setSelectedIds(new Set());
									}}
									className={`px-3 py-2 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
										eventPeriod === p.id
											? 'bg-fg text-panel border-fg'
											: 'bg-transparent text-fg-muted border-rim-2 hover:border-fg-muted'
									}`}
								>
									{t(p.label)}
								</button>
							))}
							<button
								onClick={() => {
									setFilterNoSnapshot(v => !v);
									setSelectedIds(new Set());
								}}
								className={`px-3 py-2 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
									filterNoSnapshot
										? 'bg-fg text-panel border-fg'
										: 'bg-transparent text-fg-muted border-rim-2 hover:border-fg-muted'
								}`}
							>
								{t('Without snapshots')}
							</button>
						</div>
						<input
							value={eventSearch}
							onChange={e => {
								setEventSearch(e.target.value);
								setSelectedIds(new Set());
							}}
							placeholder={t('Search species…')}
							className="flex-1 min-w-0 bg-panel border border-rim rounded-lg px-3 py-2 text-xs text-fg outline-none focus:border-accent transition-colors"
						/>
						<span className="text-xs text-fg-muted shrink-0">
							{counts.records(filteredEvents.length)}
						</span>
					</div>

					{/* Bulk action bar */}
					{selectedIds.size > 0 && (
						<div className="flex items-center justify-between gap-3 px-4 py-3 mb-3 bg-alert/10 border border-alert/30 rounded-xl">
							<span className="text-sm font-medium text-alert">
								{t('Selected:')} {selectedIds.size}
							</span>
							<div className="flex gap-2">
								<button
									onClick={() => setSelectedIds(new Set())}
									className="text-xs px-3 py-2 bg-panel-2 text-fg-muted rounded-lg cursor-pointer hover:text-fg transition-colors border border-rim-2"
								>
									{t('Cancel')}
								</button>
								<button
									onClick={bulkDelete}
									disabled={bulkDeleting}
									className="text-xs px-3 py-2 bg-alert text-white font-semibold rounded-lg cursor-pointer hover:opacity-90 transition-opacity disabled:opacity-50"
								>
									{bulkDeleting ? t('Deleting…') : `${t('Delete')} ${selectedIds.size}`}
								</button>
							</div>
						</div>
					)}

					{/* Events list */}
					{eventsLoading ? (
						<p className="text-sm text-fg-muted text-center py-8">{t('Loading…')}</p>
					) : filteredEvents.length === 0 ? (
						<p className="text-sm text-fg-muted text-center py-8 bg-panel border border-rim rounded-xl">
							{t('No sightings')}
						</p>
					) : (
						<div className="bg-panel border border-rim rounded-xl overflow-hidden">
							{/* Select-all header */}
							<div
								className="flex items-center gap-3 px-4 py-2 border-b border-rim bg-panel-2"
								onClick={e => e.stopPropagation()}
							>
								<input
									type="checkbox"
									checked={allFilteredSelected}
									onChange={toggleSelectAll}
									className="accent-accent w-4 h-4 cursor-pointer shrink-0"
								/>
								<span className="text-xs font-semibold text-fg-muted uppercase tracking-wider">
									{allFilteredSelected ? t('Deselect all') : t('Select all')}
								</span>
							</div>
							<div className="max-h-[60vh] overflow-y-auto">
								{filteredEvents.map(e => (
									<div
										key={e.id}
										onClick={() => setSelectedEvent(e)}
										className={`flex items-center gap-3 px-4 py-3 border-b border-rim last:border-b-0 hover:bg-panel-2 transition-colors cursor-pointer ${selectedIds.has(e.id) ? 'bg-accent/5' : ''}`}
									>
										{/* Checkbox */}
										<div
											onClick={ev => {
												ev.stopPropagation();
												toggleSelect(e.id);
											}}
											className="shrink-0 p-1 -m-1"
										>
											<input
												type="checkbox"
												checked={selectedIds.has(e.id)}
												onChange={() => toggleSelect(e.id)}
												className="accent-accent w-4 h-4 cursor-pointer"
											/>
										</div>
										<div className="flex-1 min-w-0">
											<div className="flex items-center gap-2">
												<span className="text-sm font-medium text-fg truncate">{e.species}</span>
												<span
													className={`text-xs px-2 py-1 rounded font-medium shrink-0 ${e.source === 'audio' ? 'bg-blue-500/20 text-blue-400' : 'bg-panel-2 text-fg-muted'}`}
												>
													{e.source === 'audio' ? t('Audio') : t('Video')}
												</span>
												{!e.has_snapshot && e.source !== 'audio' && (
													<span className="text-xs px-2 py-1 rounded bg-fg-muted/20 text-fg-muted font-medium shrink-0">
														{t('No photo')}
													</span>
												)}
												{exclusions.some(
													ex =>
														ex.species === e.species &&
														(e.source === 'audio' ? ex.exclude_audio : ex.exclude_video)
												) && (
													<span className="text-xs px-2 py-1 rounded bg-orange-500/20 text-orange-400 font-medium shrink-0">
														{t('Excluded')}
													</span>
												)}
											</div>
											<p className="text-xs text-fg-muted mt-1">
												{fmtDatetime(e.start_time, locale)} · {fmtScore(e.score)}
											</p>
										</div>
										{/* Exclude toggle */}
										{confirmId !== e.id &&
											(() => {
												const ex = exclusions.find(x => x.species === e.species);
												const excluded = !!ex;
												return (
													<button
														onClick={async ev => {
															ev.stopPropagation();
															if (excluded) {
																await removeExclusion(e.species);
															} else {
																await api.setExclusion(pass!, e.species, true, true);
																loadExclusions();
															}
														}}
														title={excluded ? t('Include species') : t('Exclude species')}
														className={`p-2 shrink-0 transition-colors cursor-pointer ${excluded ? 'text-orange-400 hover:text-fg-muted' : 'text-fg-muted hover:text-orange-400'}`}
													>
														<FaBan className="w-4 h-4" />
													</button>
												);
											})()}

										{confirmId === e.id ? (
											<div
												className="flex items-center gap-2 shrink-0"
												onClick={ev => ev.stopPropagation()}
											>
												<button
													onClick={() => deleteEvent(e.id)}
													className="text-xs px-3 py-2 bg-alert text-white font-semibold rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
												>
													{t('Delete')}
												</button>
												<button
													onClick={() => setConfirmId(null)}
													className="text-xs px-3 py-2 bg-panel-2 text-fg-muted rounded-lg cursor-pointer hover:text-fg transition-colors border border-rim-2"
												>
													{t('No')}
												</button>
											</div>
										) : (
											<button
												onClick={ev => {
													ev.stopPropagation();
													setConfirmId(e.id);
												}}
												className="text-fg-muted hover:text-alert transition-colors cursor-pointer p-2 shrink-0"
												title={t('Delete')}
											>
												<FaTrashAlt className="w-4 h-4" />
											</button>
										)}
									</div>
								))}
							</div>
						</div>
					)}
				</section>
			</div>
		</div>
	);
}
