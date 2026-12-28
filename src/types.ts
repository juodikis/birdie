export interface Sighting {
	id: string;
	species: string;
	camera: string;
	start_time: number;
	end_time: number | null;
	score: number;
	has_snapshot: boolean;
	has_clip: boolean;
	temp: number | null;
	humidity: number | null;
	source?: 'video' | 'audio';
	// BirdNET-Go audio sightings only
	scientific_name?: string | null;
	clip_name?: string | null;
	bird_image_url?: string | null;
}

export interface SpeciesSummary {
	species: string;
	count: number;
	last_seen: number;
	best_score: number;
	example_id: string | null;
}

export interface Config {
	camera: string;
	minConfidence: number;
}

export interface Stats {
	today: number;
	week: number;
	total: number;
	species: number;
	bestDay: number;
	peakHour: number | null;
	topSpecies: { species: string; count: number }[];
	topSpeciesByPeriod: {
		'24h': { species: string; count: number }[];
		'7d': { species: string; count: number }[];
		month: { species: string; count: number }[];
		all: { species: string; count: number }[];
	};
	hourly: number[];
	hourlyByDay: number[][]; // [dayOfWeek 0-6][hour 0-23]
	daily14: { date: string; count: number }[];
	daily30: { date: string; count: number }[];
	avgDuration: { species: string; avgMinutes: number }[];
	tempHumidityGrid?: {
		grid: number[][]; // [tempBin 0-7][humBin 0-9]
		tempLabels: string[];
		humLabels: string[];
		total: number;
	};
	firstSeenTimeline?: { species: string; first_seen: number }[];
	newSpeciesPerMonth?: { month: string; newSpecies: number }[];
	speciesRegularity?: { species: string; activeDays: number; totalDays: number; pct: number }[];
	audioOnlySpecies?: { count: number; list: { species: string; audio_count: number }[] };
	diversityGrowth?: { month: string; cumulative: number }[];
}

export interface SpeciesExclusion {
	species: string;
	exclude_video: number; // 0 or 1
	exclude_audio: number; // 0 or 1
}

/** Pages shown in the sidebar */
export type Page = 'feed' | 'timeline' | 'statistics';

/** Tabs shown in the tab bar */
export type Tab = 'live' | 'sightings' | 'stats';

export interface WsStatus {
	connected: boolean;
	frigate: 'ok' | 'error' | 'unknown';
	camera: string;
	error?: string;
}
