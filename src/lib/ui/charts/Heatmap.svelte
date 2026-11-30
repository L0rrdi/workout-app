<script lang="ts">
	import { addDays, fmtDate, weekStart } from '#lib/domain/dates.ts';

	// GitHub-style calendar: columns = weeks (Mon-start), rows = weekdays.
	// Sequential single hue: count 0 → empty fill, 1/2/3+ → three steps of one hue.
	let {
		days,
		today,
		weeks = 26
	}: { days: { date: string; count: number; kinds?: string }[]; today: string; weeks?: number } = $props();

	let active = $state<{ date: string; count: number; x: number; y: number } | null>(null);
	let scroller = $state<HTMLDivElement | null>(null);
	// Start scrolled to the most recent week.
	$effect(() => {
		if (scroller) scroller.scrollLeft = scroller.scrollWidth;
	});

	const byDate = $derived(new Map(days.map((d) => [d.date, d])));
	const start = $derived(addDays(weekStart(today), -7 * (weeks - 1)));
	const cols = $derived(
		Array.from({ length: weeks }, (_, w) =>
			Array.from({ length: 7 }, (_, d) => {
				const date = addDays(start, w * 7 + d);
				return { date, count: date > today ? -1 : (byDate.get(date)?.count ?? 0) };
			})
		)
	);
	const months = $derived(
		cols
			.map((c, i) => ({ i, m: c[0].date.slice(5, 7), d: c[0].date }))
			.filter((c, i, arr) => i === 0 || c.m !== arr[i - 1].m)
			.map((c) => ({ i: c.i, label: new Date(c.d + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }) }))
	);
	const total = $derived(days.filter((d) => d.date >= start).reduce((s, d) => s + d.count, 0));

	function fill(n: number): string {
		if (n < 0) return 'transparent';
		if (n === 0) return 'var(--fill)';
		const pct = n === 1 ? 45 : n === 2 ? 72 : 100;
		return `color-mix(in srgb, var(--blue) ${pct}%, var(--surface))`;
	}
</script>

<div class="relative">
	<div class="overflow-x-auto pb-1 [scrollbar-width:none]" bind:this={scroller}>
		<div class="inline-grid gap-[3px]" style="grid-template-columns: repeat({weeks}, 13px)">
			{#each months as m (m.i)}
				<span class="t-cap text-label-2" style="grid-column:{m.i + 1} / span 4; grid-row:1">{m.label}</span>
			{/each}
			{#each cols as col, w (w)}
				{#each col as c, d (c.date)}
					<button
						type="button"
						tabindex={c.count < 0 ? -1 : 0}
						aria-label="{fmtDate(c.date, today)}: {c.count < 0 ? 'future' : `${c.count} workout${c.count === 1 ? '' : 's'}`}"
						class="h-[13px] w-[13px] rounded-[3px] outline-offset-1"
						style="grid-column:{w + 1}; grid-row:{d + 2}; background:{fill(c.count)}"
						onpointerenter={(e) => c.count >= 0 && (active = { ...c, x: (e.currentTarget as HTMLElement).offsetLeft, y: (e.currentTarget as HTMLElement).offsetTop })}
						onfocus={(e) => c.count >= 0 && (active = { ...c, x: (e.currentTarget as HTMLElement).offsetLeft, y: (e.currentTarget as HTMLElement).offsetTop })}
						onpointerleave={() => (active = null)}
						onblur={() => (active = null)}
					></button>
				{/each}
			{/each}
		</div>
	</div>
	{#if active}
		<div class="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-elevated px-2.5 py-1.5 text-center whitespace-nowrap shadow-lg ring-1 ring-separator" style="left:{active.x + 6 - (scroller?.scrollLeft ?? 0)}px; top:{active.y - 4}px">
			<div class="t-sub font-semibold">{active.count} workout{active.count === 1 ? '' : 's'}</div>
			<div class="t-cap text-label-2">{fmtDate(active.date, today)}</div>
		</div>
	{/if}
	<div class="t-cap mt-2 flex items-center justify-between text-label-2">
		<span>{total} workouts in {Math.round(weeks / 4.35)} months</span>
		<span class="flex items-center gap-1">
			Less
			{#each [0, 1, 2, 3] as n (n)}<span class="h-[11px] w-[11px] rounded-[3px]" style="background:{fill(n)}"></span>{/each}
			More
		</span>
	</div>
</div>
