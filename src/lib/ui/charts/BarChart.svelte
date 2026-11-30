<script lang="ts">
	import { niceTicks, tickLabel } from './scale.ts';

	export type Bar = { x: string; y: number; label?: string };

	// Single-series columns: ≤24px wide, 4px rounded top, square at the baseline,
	// per-bar hover/focus tooltip, current (last) bar emphasised.
	let {
		bars,
		height = 160,
		color = 'var(--blue)',
		format = (v: number) => tickLabel(v),
		xLabel = (x: string) => x,
		ariaLabel = 'Bar chart'
	}: {
		bars: Bar[];
		height?: number;
		color?: string;
		format?: (v: number) => string;
		xLabel?: (x: string) => string;
		ariaLabel?: string;
	} = $props();

	let width = $state(320);
	let active = $state<number | null>(null);

	const pad = { t: 12, r: 8, b: 22, l: 40 };
	const ticks = $derived(niceTicks(0, Math.max(1, ...bars.map((b) => b.y)), 3));
	const top = $derived(ticks.at(-1)!);
	const iw = $derived(Math.max(10, width - pad.l - pad.r));
	const ih = $derived(height - pad.t - pad.b);
	const band = $derived(iw / Math.max(1, bars.length));
	const bw = $derived(Math.min(24, band - 2));
	const sy = (v: number) => pad.t + ih - (v / (top || 1)) * ih;
	const every = $derived(Math.max(1, Math.ceil(bars.length / Math.max(1, Math.floor(iw / 44)))));

	function barPath(i: number, v: number): string {
		const x = pad.l + i * band + (band - bw) / 2;
		const y = sy(v);
		const h = pad.t + ih - y;
		if (h <= 0) return '';
		const r = Math.min(4, h, bw / 2);
		return `M${x},${pad.t + ih}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${pad.t + ih}Z`;
	}
</script>

<div class="relative select-none" bind:clientWidth={width}>
	<svg {width} {height} role="img" aria-label={ariaLabel} class="block">
		{#each ticks as t (t)}
			<line x1={pad.l} x2={width - pad.r} y1={sy(t)} y2={sy(t)} stroke="var(--separator)" stroke-width="1" />
			<text x={pad.l - 8} y={sy(t)} dy="0.32em" text-anchor="end" class="fill-label-2 text-[11px] tabular">{format(t)}</text>
		{/each}
		{#each bars as b, i (b.x)}
			<path d={barPath(i, b.y)} fill={color} opacity={active == null ? (i === bars.length - 1 ? 1 : 0.55) : active === i ? 1 : 0.35} />
			<!-- hit target: the whole band -->
			<rect
				x={pad.l + i * band}
				y={pad.t}
				width={band}
				height={ih}
				fill="transparent"
				role="button"
				tabindex="0"
				aria-label="{b.label ?? xLabel(b.x)}: {format(b.y)}"
				onpointerenter={() => (active = i)}
				onpointerdown={() => (active = i)}
				onpointerleave={(e) => e.pointerType === 'mouse' && (active = null)}
				onfocus={() => (active = i)}
				onblur={() => (active = null)}
				class="outline-none"
			/>
			{#if i % every === (bars.length - 1) % every}
				<text x={pad.l + i * band + band / 2} y={height - 6} text-anchor="middle" class="fill-label-2 text-[11px]">{xLabel(b.x)}</text>
			{/if}
		{/each}
	</svg>
	{#if active != null}
		{@const b = bars[active]}
		{@const left = Math.min(Math.max(pad.l + active * band + band / 2, 70), width - 70)}
		<div class="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg bg-elevated px-2.5 py-1.5 text-center shadow-lg ring-1 ring-separator" style="left:{left}px">
			<div class="t-headline leading-tight tabular">{format(b.y)}</div>
			<div class="t-cap text-label-2">{b.label ?? xLabel(b.x)}</div>
		</div>
	{/if}
</div>
