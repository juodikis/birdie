import type { Language } from './i18n';
import type { Sighting, SpeciesSummary, Config, Stats, SpeciesExclusion } from '../types';

async function req<T>(path: string, init?: RequestInit): Promise<T> {
	const r = await fetch(path, init);
	if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
	return r.json() as Promise<T>;
}

export const api = {
	events(params: Record<string, string | number> = {}): Promise<Sighting[]> {
		const qs = new URLSearchParams(
			Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)]))
		).toString();
		return req<Sighting[]>(`/api/events${qs ? '?' + qs : ''}`);
	},

	stats: (includeBird = false): Promise<Stats> =>
		req<Stats>(`/api/stats${includeBird ? '?includeBird=1' : ''}`),

	birds: (days = 90): Promise<SpeciesSummary[]> => req<SpeciesSummary[]>(`/api/birds?days=${days}`),

	config: (): Promise<Config> => req<Config>('/api/config'),

	sync: (pass: string): Promise<{ ok: boolean }> =>
		req('/api/frigate/sync', { method: 'POST', headers: { 'x-admin-pass': pass } }),

	deleteSighting: (id: string, password: string): Promise<{ ok: boolean }> =>
		req(`/api/events/${id}`, {
			method: 'DELETE',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ password }),
		}),

	deleteMultiple: (ids: string[], password: string): Promise<{ ok: boolean; deleted: number }> =>
		req('/api/events', {
			method: 'DELETE',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ ids, password }),
		}),

	speciesInfo: (
		name: string,
		language: Language
	): Promise<{ ok: boolean; info: Record<string, string> }> =>
		req(`/api/species/${encodeURIComponent(name)}/info?lang=${language}`),

	speciesPhoto: (name: string): Promise<{ ok: boolean; photoUrl: string | null }> =>
		req(`/api/species/${encodeURIComponent(name)}/photo`),

	weather: (): Promise<{
		ok: boolean;
		temp: { state: string; unit: string } | null;
		humidity: { state: string; unit: string } | null;
	}> => req('/api/weather'),

	birdnetInfo: (
		id: string
	): Promise<{
		ok: boolean;
		birdnetId: number | null;
		scientificName: string | null;
		birdImageUrl: string | null;
		clipName: string | null;
		audioUrl: string | null;
		spectrogramUrl: string | null;
	}> => req(`/api/events/${id}/birdnet`),

	adminExclusions: (pass: string): Promise<SpeciesExclusion[]> =>
		fetch('/api/admin/exclusions', { headers: { 'x-admin-pass': pass } }).then(r => r.json()),

	setExclusion: (
		pass: string,
		species: string,
		video: boolean,
		audio: boolean
	): Promise<{ ok: boolean }> =>
		req('/api/admin/exclusions', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'x-admin-pass': pass },
			body: JSON.stringify({ species, video, audio }),
		}),

	removeExclusion: (pass: string, species: string): Promise<{ ok: boolean }> =>
		req(`/api/admin/exclusions/${encodeURIComponent(species)}`, {
			method: 'DELETE',
			headers: { 'x-admin-pass': pass },
		}),

	adminEvents: (pass: string, days: number): Promise<Sighting[]> =>
		fetch(`/api/admin/events?days=${days}`, { headers: { 'x-admin-pass': pass } }).then(r =>
			r.json()
		),

	adminDeleteSighting: (pass: string, id: string): Promise<{ ok: boolean }> =>
		req(`/api/events/${id}`, {
			method: 'DELETE',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ password: pass }),
		}),

	snapshotUrl: (id: string) => `/api/events/${id}/snapshot.jpg`,
	clipUrl: (id: string) => `/api/events/${id}/clip.mp4`,
	audioUrl: (id: string) => `/api/events/${id}/audio`,
	spectrogramUrl: (id: string) => `/api/events/${id}/spectrogram`,
	streamUrl: (camera: string) => `/api/${camera}`,
	latestUrl: (camera: string) => `/api/${camera}/latest.jpg`,
};
