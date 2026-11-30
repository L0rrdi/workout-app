<script lang="ts">
	import Avatar from './Avatar.svelte';
	import Heatmap from './charts/Heatmap.svelte';
	import { fmtCompact, fmtDuration, type Unit } from '#lib/domain/units.ts';

	let {
		name,
		picture,
		bio = null,
		totals,
		streak,
		activity,
		today,
		unit
	}: {
		name: string;
		picture: string | null;
		bio?: string | null;
		totals: { workouts: number; duration_s: number; volume_kg: number };
		streak: number;
		activity: { date: string; count: number }[];
		today: string;
		unit: Unit;
	} = $props();
</script>

<div class="mt-2 flex flex-col items-center text-center">
	<Avatar {name} {picture} size={84} />
	<h1 class="t-title mt-3">{name}</h1>
	{#if bio}<p class="t-sub mt-1 max-w-sm text-label-2">{bio}</p>{/if}
</div>

<div class="card mt-5 grid grid-cols-4 divide-x divide-separator py-3 text-center">
	<div><div class="t-headline tabular">{totals.workouts}</div><div class="t-cap text-label-2">Workouts</div></div>
	<div><div class="t-headline tabular">{streak}</div><div class="t-cap text-label-2">Week streak</div></div>
	<div><div class="t-headline tabular">{fmtCompact(unit === 'lbs' ? totals.volume_kg / 0.45359237 : totals.volume_kg)}</div><div class="t-cap text-label-2">{unit} lifted</div></div>
	<div><div class="t-headline tabular">{totals.duration_s ? fmtDuration(totals.duration_s).replace(/ \d+m$/, '') : '—'}</div><div class="t-cap text-label-2">Time</div></div>
</div>

<div class="card mt-3 p-4"><Heatmap days={activity} {today} weeks={26} /></div>
