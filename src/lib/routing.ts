import type { Tab } from '../types';

const TABS: Tab[] = ['live', 'sightings', 'stats'];

export function parsePath(pathname: string): { tab: Tab; search: URLSearchParams } {
	const path = pathname.replace(/^\//, '') || 'live';
	const tab = TABS.includes(path as Tab) ? (path as Tab) : 'live';
	return { tab, search: new URLSearchParams(window.location.search) };
}

export function buildPath(tab: Tab, params?: Record<string, string>): string {
	const q = new URLSearchParams(params);
	const qs = q.toString();
	return `/${tab}${qs ? '?' + qs : ''}`;
}

export function getTabFromPath(pathname: string): Tab {
	const path = pathname.replace(/^\//, '') || 'live';
	return TABS.includes(path as Tab) ? (path as Tab) : 'live';
}
