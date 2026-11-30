export type Unit = 'kg' | 'lbs';

export const KG_PER_LB = 0.45359237;

/** Round to at most `dp` decimals without float noise (2.4999999 → 2.5). */
export function round(n: number, dp = 2): number {
	const f = 10 ** dp;
	return Math.round((n + Number.EPSILON) * f) / f;
}

/** kg (storage) → number in the user's display unit. */
export function toDisplay(kg: number | null, unit: Unit): number | null {
	if (kg == null) return null;
	return unit === 'lbs' ? round(kg / KG_PER_LB, 1) : round(kg, 2);
}

/** number in display unit → kg (storage). */
export function fromDisplay(value: number | null, unit: Unit): number | null {
	if (value == null || !Number.isFinite(value)) return null;
	return unit === 'lbs' ? round(value * KG_PER_LB, 4) : round(value, 3);
}

/** "62.5 kg", "bw" for bodyweight. */
export function fmtWeight(kg: number | null, unit: Unit, opts: { suffix?: boolean } = {}): string {
	const v = toDisplay(kg, unit);
	if (v == null) return 'BW';
	return opts.suffix === false ? fmtNumber(v) : `${fmtNumber(v)} ${unit}`;
}

/** Large values like volume: 12 345 kg → "12.3k". */
export function fmtCompact(n: number): string {
	if (Math.abs(n) >= 100_000) return `${Math.round(n / 1000)}k`;
	if (Math.abs(n) >= 10_000) return `${round(n / 1000, 1)}k`;
	return fmtNumber(Math.round(n));
}

export function fmtNumber(n: number): string {
	return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n);
}

/**
 * Parse a user-typed decimal. Accepts "," or "." as decimal separator
 * (Norwegian keyboards), ignores spaces. Returns null for empty/invalid.
 */
export function parseDecimal(input: string): number | null {
	const s = input.trim().replace(/\s/g, '').replace(',', '.');
	if (s === '' || s === '.' || s === '-') return null;
	if (!/^-?\d*\.?\d*$/.test(s)) return null;
	const n = Number(s);
	return Number.isFinite(n) ? n : null;
}

export function fmtDistance(m: number | null): string {
	if (m == null) return '';
	return m >= 1000 ? `${round(m / 1000, 2)} km` : `${Math.round(m)} m`;
}

/** Seconds → "1h 05m", "42m", "45s". */
export function fmtDuration(s: number | null | undefined): string {
	if (!s) return '—';
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	if (h) return `${h}h ${String(m).padStart(2, '0')}m`;
	if (m) return `${m}m`;
	return `${s}s`;
}

/** Seconds → "1:05:09" / "4:09" clock style. */
export function fmtClock(s: number): string {
	s = Math.max(0, Math.floor(s));
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const sec = s % 60;
	const mm = h ? String(m).padStart(2, '0') : String(m);
	return `${h ? h + ':' : ''}${mm}:${String(sec).padStart(2, '0')}`;
}

/** Pace in seconds per km → "5:12 /km". */
export function fmtPace(durationS: number | null, distanceM: number | null): string {
	if (!durationS || !distanceM) return '';
	return `${fmtClock(durationS / (distanceM / 1000))} /km`;
}
