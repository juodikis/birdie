/**
 * Estimate a rough rarity tier from a species score (0-1).
 * Since Frigate doesn't provide rarity data we approximate from detection frequency.
 * This is used only for visual display — not scientifically accurate.
 */
export function scoreToRarity(score: number): 'high' | 'medium' | 'low' {
	if (score >= 0.8) return 'high';
	if (score >= 0.5) return 'medium';
	return 'low';
}

/** Duration in minutes from start/end unix timestamps. Returns null if end is missing. */
export function durationMins(start: number, end: number | null): number | null {
	if (!end || end <= start) return null;
	return +((end - start) / 60).toFixed(1);
}
