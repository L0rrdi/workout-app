// All workout dates are local calendar dates ("YYYY-MM-DD"), never UTC instants.
// Arithmetic is done on UTC-midnight timestamps of those strings, so DST and the
// server's own timezone can't shift a day.

const DAY = 86_400_000;

export const DEFAULT_TZ = 'Europe/Oslo';

/** Today's date in a timezone as YYYY-MM-DD. */
export function today(tz: string = DEFAULT_TZ, now: number = Date.now()): string {
	try {
		return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(now);
	} catch {
		return new Intl.DateTimeFormat('en-CA', { timeZone: DEFAULT_TZ }).format(now);
	}
}

export function isDate(s: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
	const t = Date.parse(s + 'T00:00:00Z');
	// Round-trip so impossible dates like 2026-02-30 (which JS rolls over) are rejected.
	return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
}

function ms(d: string): number {
	return Date.parse(d + 'T00:00:00Z');
}

function str(t: number): string {
	return new Date(t).toISOString().slice(0, 10);
}

export function addDays(d: string, n: number): string {
	return str(ms(d) + n * DAY);
}

export function diffDays(a: string, b: string): number {
	return Math.round((ms(a) - ms(b)) / DAY);
}

/** Monday of the ISO week containing `d`. */
export function weekStart(d: string): string {
	const day = new Date(ms(d)).getUTCDay(); // 0 = Sunday
	return addDays(d, -((day + 6) % 7));
}

export function monthStart(d: string): string {
	return d.slice(0, 8) + '01';
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
	const key = JSON.stringify(opts);
	let f = fmtCache.get(key);
	if (!f) {
		f = new Intl.DateTimeFormat('en-GB', { ...opts, timeZone: 'UTC' });
		fmtCache.set(key, f);
	}
	return f;
}

/** "Mon 3 Nov", or "Mon 3 Nov 2025" when not in `todayStr`'s year. */
export function fmtDate(d: string, todayStr?: string): string {
	const sameYear = todayStr ? d.slice(0, 4) === todayStr.slice(0, 4) : true;
	return fmt({ weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) }).format(ms(d));
}

export function fmtDateLong(d: string): string {
	return fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(ms(d));
}

export function fmtShort(d: string): string {
	return fmt({ day: 'numeric', month: 'short' }).format(ms(d));
}

export function fmtMonth(d: string): string {
	return fmt({ month: 'long', year: 'numeric' }).format(ms(d));
}

/** "Today", "Yesterday", "3 days ago", else a date. */
export function relativeDay(d: string, todayStr: string): string {
	const n = diffDays(todayStr, d);
	if (n === 0) return 'Today';
	if (n === 1) return 'Yesterday';
	if (n > 1 && n < 7) return `${n} days ago`;
	return fmtDate(d, todayStr);
}

/** Relative time for timestamps like "2026-11-30 17:42:01" (UTC, from SQLite). */
export function timeAgo(sqlUtc: string, now: number = Date.now()): string {
	const t = Date.parse(sqlUtc.replace(' ', 'T') + (sqlUtc.endsWith('Z') ? '' : 'Z'));
	const s = Math.max(0, Math.round((now - t) / 1000));
	if (s < 60) return 'now';
	if (s < 3600) return `${Math.floor(s / 60)}m`;
	if (s < 86400) return `${Math.floor(s / 3600)}h`;
	if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
	return fmtShort(new Date(t).toISOString().slice(0, 10));
}

/** Consecutive weeks (ending this week or last week) with at least one workout. */
export function weekStreak(dates: string[], todayStr: string): number {
	const weeks = new Set(dates.map(weekStart));
	let w = weekStart(todayStr);
	if (!weeks.has(w)) w = addDays(w, -7);
	let n = 0;
	while (weeks.has(w)) {
		n++;
		w = addDays(w, -7);
	}
	return n;
}
