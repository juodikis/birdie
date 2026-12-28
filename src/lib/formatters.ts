export function fmtTime(unix: number, locale: string): string {
	return new Date(unix * 1000).toLocaleTimeString(locale, {
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
	});
}

export function fmtDate(unix: number, locale: string): string {
	return new Date(unix * 1000).toLocaleDateString(locale, {
		day: '2-digit',
		month: 'short',
		year: 'numeric',
	});
}

export function fmtDateTime(unix: number, locale: string): string {
	return new Date(unix * 1000).toLocaleString(locale, {
		day: '2-digit',
		month: 'short',
		hour: '2-digit',
		minute: '2-digit',
	});
}

// Alias for AdminPage compatibility
export const fmtDatetime = fmtDateTime;

export function fmtScore(score: number): string {
	return `${Math.round(score * 100)}%`;
}

export function fmtHour(h: number): string {
	return `${String(h).padStart(2, '0')}:00`;
}

export function scoreBadgeClass(score: number): string {
	if (score >= 0.8) return 'bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/30';
	if (score >= 0.5) return 'bg-stone-500/20 text-stone-500 ring-1 ring-stone-500/30';
	return 'bg-rose-500/20 text-rose-400 ring-1 ring-rose-500/30';
}

export function fmtRelativeTime(unix: number, locale: string): string {
	const diff = Date.now() / 1000 - unix;
	if (diff < 60) return locale === 'lt-LT' ? 'prieš kelias sekundes' : 'a few seconds ago';
	const relative = new Intl.RelativeTimeFormat(locale);
	if (diff < 3600) return relative.format(-Math.floor(diff / 60), 'minute');
	if (diff < 86400) return relative.format(-Math.floor(diff / 3600), 'hour');
	return relative.format(-Math.floor(diff / 86400), 'day');
}
