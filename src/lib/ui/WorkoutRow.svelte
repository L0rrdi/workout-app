<script lang="ts">
	import Icon from './Icon.svelte';
	import { fmtCompact, fmtDistance, fmtDuration, type Unit } from '#lib/domain/units.ts';
	import { isCardio, type WorkoutSummary } from '#lib/domain/types.ts';

	let { w, unit }: { w: WorkoutSummary; unit: Unit } = $props();

	const d = $derived(new Date(w.date + 'T00:00:00Z'));
	const day = $derived(d.getUTCDate());
	const wd = $derived(d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }));
	const vol = $derived(unit === 'lbs' ? w.volume_kg / 0.45359237 : w.volume_kg);
</script>

<a href="/workouts/{w.id}" class="pressable flex items-center gap-3 px-4 py-2.5" style="--inset:66px">
	<span class="flex w-10 shrink-0 flex-col items-center leading-none">
		<span class="t-cap font-semibold text-accent uppercase">{wd}</span>
		<span class="t-title tabular">{day}</span>
	</span>
	<span class="min-w-0 flex-1">
		<span class="flex items-center gap-1.5">
			<span class="truncate font-semibold">{w.title}</span>
			{#if w.visibility === 'friends'}<Icon name="people" size={14} class="shrink-0 text-label-3" />{/if}
		</span>
		<span class="t-foot block truncate text-label-2">
			{#if isCardio(w.kind)}
				{[w.distance_m ? fmtDistance(w.distance_m) : null, w.duration_s ? fmtDuration(w.duration_s) : null].filter(Boolean).join(' · ') || 'Cardio'}
			{:else}
				{w.exercise_names.join(', ') || 'No exercises'}
			{/if}
		</span>
		{#if !isCardio(w.kind)}
			<span class="t-cap mt-0.5 flex gap-3 text-label-3 tabular">
				<span>{w.set_count} sets</span>
				{#if w.volume_kg}<span>{fmtCompact(vol)} {unit}</span>{/if}
				{#if w.duration_s}<span>{fmtDuration(w.duration_s)}</span>{/if}
				{#if w.tag}<span>{w.tag}</span>{/if}
			</span>
		{/if}
	</span>
	<Icon name="chevronRight" size={16} stroke={2.6} class="text-label-3" />
</a>
