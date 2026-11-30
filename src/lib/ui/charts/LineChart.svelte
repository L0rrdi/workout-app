<script lang="ts">
	import { goto } from '$app/navigation';
	import { niceTicks, tickLabel } from './scale.ts';

	export type Point = { x: string; y: number; label?: string; href?: string };

	// Single-series line: 2px line, 10% area wash, end-dot with surface ring,
	// hairline grid, crosshair + tooltip on hover/touch/keyboard.
	let {
		points,
		height = 180,
		color = 'var(--blue)',
		format = (v: number) => tickLabel(v),
		xLabel = (x: string) => x,
		ariaLabel = 'Line chart',
		zeroBased = false
	}: {
		points: Point[];
		height?: number;
		color?: string;
		format?: (v: number) => string;
		xLabel?: (x: string) => string;
		ariaLabel?: string;
		zeroBased?: boolean;
	} = $props();

	let width = $state(320);
	let active = $state<number | null>(null);

	const pad = { t: 12, r: 12, b: 22, l: 40 };
	const ys = $derived(points.map((p) => p.y));
	const ticks = $derived(niceTicks(zeroBased ? 0 : Math.min(...ys), Math.max(...ys), 4));
	const y0 = $derived(ticks[0]);
	const y1 = $derived(ticks.at(-1)!);
	const iw = $derived(Math.max(10, width - pad.l - pad.r));
	const ih = $derived(height - pad.t - pad.b);
	const sx = (i: number) => pad.l + (points.length <= 1 ? iw / 2 : (i / (points.length - 1)) * iw);
	const sy = (v: number) => pad.t + ih - ((v - y0) / (y1 - y0 || 1)) * ih;

	const line = $derived(points.map((p, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(p.y).toFixed(1)}`).join(''));
	const area = $derived(points.length ? `${line}L${sx(points.length - 1)},${pad.t + ih}L${sx(0)},${pad.t + ih}Z` : '');
	const xTicks = $derived.by(() => {
		const n = points.length;
		if (n <= 1) return n ? [0] : [];
		const want = Math.min(n, Math.max(2, Math.floor(iw / 80)));
		return [...new Set(Array.from({ length: want }, (_, k) => Math.round((k / (want - 1)) * (n - 1))))];
	});

	function nearest(clientX: number, el: SVGElement) {
		const r = el.getBoundingClientRect();
		const x = clientX - r.left;
		if (points.length <= 1) return 0;
		return Math.max(0, Math.min(points.length - 1, Math.round(((x - pad.l) / iw) * (points.length - 1))));
	}
	function onKey(e: KeyboardEvent) {
		if (!points.length) return;
		if (e.key === 'ArrowRight') active = Math.min(points.length - 1, (active ?? -1) + 1);
		else if (e.key === 'ArrowLeft') active = Math.max(0, (active ?? points.length) - 1);
		else if (e.key === 'Enter' && active != null && points[active].href) goto(points[active].href!);
		else return;
		e.preventDefault();
	}

	const tip = $derived(active != null ? points[active] : null);
	const last = $derived(points.at(-1));
</script>

<div class="relative select-none" bind:clientWidth={width}>
	{#if points.length === 0}
		<div class="t-sub flex items-center justify-center text-label-2" style="height:{height}px">No data yet</div>
	{:else}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (keyboard-operable chart: arrow keys move the readout) -->
		<svg
			{width}
			{height}
			role="application"
			aria-label="{ariaLabel}. Use left and right arrow keys to read values."
			tabindex="0"
			class="block touch-pan-y outline-none"
			onpointermove={(e) => (active = nearest(e.clientX, e.currentTarget))}
			onpointerdown={(e) => (active = nearest(e.clientX, e.currentTarget))}
			onpointerleave={(e) => e.pointerType === 'mouse' && (active = null)}
			onclick={() => active != null && points[active].href && goto(points[active].href!)}
			onkeydown={onKey}
			onblur={() => (active = null)}
		>
			{#each ticks as t (t)}
				<line x1={pad.l} x2={width - pad.r} y1={sy(t)} y2={sy(t)} stroke="var(--separator)" stroke-width="1" />
				<text x={pad.l - 8} y={sy(t)} dy="0.32em" text-anchor="end" class="fill-label-2 text-[11px] tabular">{format(t)}</text>
			{/each}
			{#each xTicks as i (i)}
				<text x={sx(i)} y={height - 6} text-anchor={i === 0 && points.length > 1 ? 'start' : i === points.length - 1 && points.length > 1 ? 'end' : 'middle'} class="fill-label-2 text-[11px]">
					{xLabel(points[i].x)}
				</text>
			{/each}
			<path d={area} fill={color} opacity="0.1" />
			<path d={line} fill="none" stroke={color} stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
			{#if points.length < 40}
				{#each points as p, i (i)}<circle cx={sx(i)} cy={sy(p.y)} r="2.5" fill={color} />{/each}
			{/if}
			{#if last && active == null}
				<circle cx={sx(points.length - 1)} cy={sy(last.y)} r="4" fill={color} stroke="var(--surface)" stroke-width="2" />
			{/if}
			{#if tip && active != null}
				<line x1={sx(active)} x2={sx(active)} y1={pad.t} y2={pad.t + ih} stroke="var(--label-3)" stroke-width="1" />
				<circle cx={sx(active)} cy={sy(tip.y)} r="5" fill={color} stroke="var(--surface)" stroke-width="2" />
			{/if}
		</svg>
		{#if tip && active != null}
			{@const left = Math.min(Math.max(sx(active), 70), width - 70)}
			<div class="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg bg-elevated px-2.5 py-1.5 text-center shadow-lg ring-1 ring-separator" style="left:{left}px">
				<div class="t-headline leading-tight tabular">{format(tip.y)}</div>
				<div class="t-cap text-label-2">{tip.label ?? xLabel(tip.x)}</div>
			</div>
		{/if}
	{/if}
</div>
