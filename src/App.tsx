import { useI18n } from './lib/i18n';
import LanguageSwitch from './components/LanguageSwitch';
import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { api } from './lib/api';
import type { Page, Tab, Config, Sighting } from './types';
import { useWebSocket, type WsMessage } from './hooks/useWebSocket';
import { getTabFromPath, buildPath } from './lib/routing';
import Sidebar from './components/Sidebar';
import BirdIcon from './components/BirdIcon';
import EventModal from './components/EventModal';
import LiveTab from './tabs/LiveTab';
import SightingsTab from './tabs/SightingsTab';
import StatsTab from './tabs/StatsTab';
import { CgLivePhoto, CgEye, CgChart } from 'react-icons/cg';
import { HiMoon, HiSun } from 'react-icons/hi';

const TAB_TO_PAGE: Record<Tab, Page> = {
	live: 'feed',
	sightings: 'timeline',
	stats: 'statistics',
};

function pageToTab(page: Page): Tab {
	switch (page) {
		case 'feed':
			return 'live';
		case 'timeline':
			return 'sightings';
		case 'statistics':
			return 'stats';
	}
}

export default function App() {
	const { t, locale } = useI18n();
	const PAGE_TITLES: Record<Page, string> = {
		feed: t('Live feed'),
		timeline: t('Timeline'),
		statistics: t('Statistics'),
	};
	const navigate = useNavigate();
	const location = useLocation();

	const [page, setPage] = useState<Page>(() => {
		const tab = getTabFromPath(location.pathname);
		return TAB_TO_PAGE[tab] || 'feed';
	});
	const [dark, setDark] = useState<boolean>(() => {
		try {
			return localStorage.getItem('birdie-dk') === 'true';
		} catch {
			return false;
		}
	});
	const [config, setConfig] = useState<Config | null>(null);
	const [liveEvents, setLiveEvents] = useState<Sighting[]>([]);
	const [modalEvent, setModalEvent] = useState<Sighting | null>(null);
	const [deletedSightingId, setDeletedSightingId] = useState<string | null>(null);

	// Sync URL with page state
	useEffect(() => {
		try {
			localStorage.setItem('birdie-p', page);
		} catch {
			/* Storage is optional. */
		}
		const tab = pageToTab(page);
		navigate(`/${tab}`, { replace: true });
	}, [page, navigate]);

	// Handle browser back/forward
	useEffect(() => {
		const tab = getTabFromPath(location.pathname);
		setPage(TAB_TO_PAGE[tab] || 'feed');
	}, [location.pathname]);

	useEffect(() => {
		try {
			localStorage.setItem('birdie-dk', String(dark));
		} catch {
			/* Storage is optional. */
		}
	}, [dark]);
	useEffect(() => {
		api.config().then(setConfig).catch(console.error);
	}, []);

	const handleWsMessage = useCallback((msg: WsMessage) => {
		if (msg.type === 'hello' && Array.isArray(msg.recentSightings)) {
			setLiveEvents(msg.recentSightings as Sighting[]);
		} else if (msg.type === 'new_sightings') {
			const incoming = msg.sightings as Sighting[];
			setLiveEvents(prev => [...incoming, ...prev].slice(0, 20));
		}
	}, []);

	const { status: wsStatus } = useWebSocket(handleWsMessage);
	const camera = config?.camera ?? wsStatus.camera ?? '';
	const today = new Date().toLocaleDateString(locale, {
		year: 'numeric',
		month: 'long',
		day: 'numeric',
	});

	function navigateToPage(p: Page) {
		setPage(p);
	}

	function _handleTabClick(tab: Tab) {
		navigate(`/${tab}`);
		setPage(TAB_TO_PAGE[tab]);
	}

	const activeTab = getTabFromPath(location.pathname);

	return (
		<div data-dark={dark} className="flex h-dvh md:h-screen bg-canvas text-fg overflow-hidden">
			{/* ── Sidebar (hidden on mobile) ── */}
			<Sidebar
				page={page}
				setPage={navigateToPage}
				dark={dark}
				setDark={setDark}
				_wsConnected={wsStatus.connected}
				_camera={camera}
			/>

			{/* ── Main content ── */}
			<div className="flex flex-col flex-1 overflow-hidden min-w-0">
				{/* Top bar */}
				<div className="flex items-center justify-between px-4 md:px-6 py-3 bg-panel border-b border-rim shrink-0 md:hidden">
					<div className="flex items-center gap-3">
						<button
							type="button"
							onClick={() => navigateToPage('feed')}
							className="flex items-center gap-2 cursor-pointer"
						>
							<div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center shrink-0">
								<BirdIcon />
							</div>
							<span className="font-display text-lg font-semibold text-active tracking-tight">
								Birdie
							</span>
						</button>
					</div>

					<h1 className="font-display text-lg md:text-xl font-semibold text-fg tracking-tight hidden md:block">
						{PAGE_TITLES[page]}
					</h1>

					<div className="flex items-center gap-3">
						<LanguageSwitch />
						<span className="hidden sm:block text-xs text-fg-muted">{today}</span>
						<div className="hidden sm:block w-px h-4 bg-rim-2" />
						<div className="flex items-center gap-2">
							<div
								className={`w-2 h-2 rounded-full ${wsStatus.connected ? 'bg-live' : 'bg-fg-muted'}`}
							/>
							<span className="text-xs text-fg-muted">
								{wsStatus.connected ? t('Live') : t('Offline')}
							</span>
						</div>
					</div>
				</div>

				{/* Page content */}
				<div
					className={`flex-1 overflow-y-auto p-3 md:p-4 ${page === 'feed' ? 'overflow-hidden' : ''}`}
				>
					{activeTab === 'live' && (
						<LiveTab
							wsStatus={wsStatus}
							liveEvents={liveEvents.filter(e => e.source !== 'audio')}
							config={config}
							onEventClick={setModalEvent}
						/>
					)}
					{activeTab === 'sightings' && (
						<SightingsTab
							onEventClick={setModalEvent}
							deletedId={deletedSightingId}
							config={config}
						/>
					)}
					{activeTab === 'stats' && (
						<StatsTab
							onSpeciesClick={species =>
								navigate(buildPath('sightings', { species, period: 'all' }))
							}
						/>
					)}
				</div>

				{/* Mobile bottom nav */}
				<nav className="md:hidden flex border-t border-rim bg-panel shrink-0">
					{(
						[
							{
								onClick: () => navigateToPage('feed'),
								id: 'feed' as Page,
								label: t('Feed'),
								icon: <CgLivePhoto className="w-6 h-6" />,
							},
							{
								onClick: () => navigateToPage('timeline'),
								id: 'timeline' as Page,
								label: t('Sightings'),
								icon: <CgEye className="w-6 h-6" />,
							},
							{
								onClick: () => navigateToPage('statistics'),
								id: 'statistics' as Page,
								label: t('Statistics'),
								icon: <CgChart className="w-6 h-6" />,
							},
							{
								onClick: () => setDark(dark => !dark),
								id: 'theme',
								label: t('Theme'),
								icon: dark ? <HiSun className="w-6 h-6" /> : <HiMoon className="w-6 h-6" />,
							},
						] as const
					).map(n => (
						<button
							key={n.id}
							onClick={n.onClick}
							className={`flex-1 flex flex-col items-center gap-1 py-3 text-xs font-medium transition-colors ${
								page === n.id ? 'text-active' : 'text-fg-muted'
							}`}
						>
							{n.icon}
							{n.label}
						</button>
					))}
				</nav>
			</div>

			{modalEvent && (
				<EventModal
					event={modalEvent}
					onClose={() => setModalEvent(null)}
					onDeleted={id => {
						setLiveEvents(prev => prev.filter(e => e.id !== id));
						setDeletedSightingId(id);
						setModalEvent(null);
					}}
				/>
			)}
		</div>
	);
}
