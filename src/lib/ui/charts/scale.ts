/** "Nice" axis ticks covering [min, max] (≈ count ticks). */
export function niceTicks(min: number, max: number, count = 4): number[] {
	if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
	if (min === max) {
		const pad = Math.abs(min) * 0.1 || 1;
		min -= pad;
		max += pad;
	}
	const span = max - min;
	const raw = span / count;
	const mag = 10 ** Math.floor(Math.log10(raw));
	const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) ?? 10 * mag;
	const lo = Math.floor(min / step) * step;
	const hi = Math.ceil(max / step) * step;
	const out: number[] = [];
	for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v * 1e6) / 1e6);
	return out;
}

/** Axis tick label: full below 10,000, compact above. */
export function tickLabel(v: number): string {
	if (Math.abs(v) >= 10_000) return `${Math.round(v / 1000)}K`;
	return new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(v);
}
