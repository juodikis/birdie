export function log(event: string, level: 'info' | 'warn' | 'error' = 'info', error?: unknown) {
	const code = error instanceof Error && 'code' in error ? String(error.code) : undefined;
	const reason = code && /^[A-Z_]{2,24}$/.test(code) ? code : undefined;
	console.log(JSON.stringify({ time: new Date().toISOString(), level, event, reason }));
}
