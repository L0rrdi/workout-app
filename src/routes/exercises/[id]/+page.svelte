<script lang="ts">
	import { goto, refreshAll } from '$app/navigation';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Section from '#lib/ui/Section.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Toggle from '#lib/ui/Toggle.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import LineChart from '#lib/ui/charts/LineChart.svelte';
	import { api } from '#lib/client/api.ts';
	import { attempt, toast } from '#lib/client/toast.svelte.ts';
	import { fmtDate, fmtShort } from '#lib/domain/dates.ts';
	import { fmtCompact, fmtNumber, fmtWeight, round, toDisplay } from '#lib/domain/units.ts';
	import { best } from '#lib/domain/stats.ts';
	import { EQUIPMENT, label, MUSCLE_GROUPS } from '#lib/domain/types.ts';

	let { data } = $props();
	const ex = $derived(data.exercise);
	const unit = $derived(data.user!.unit);
	const disp = (kg: number) => round(toDisplay(kg, unit)!, 1);

	const allSets = $derived(data.history.flatMap((h) => h.sets));
	const records = $derived(best(allSets));
	const bodyweight = $derived(records.maxWeight == null);

	let metric = $state<'e1rm' | 'weight' | 'volume' | 'reps'>('e1rm');
	$effect(() => {
		if (bodyweight && metric !== 'reps') metric = 'reps';
	});
	const points = $derived(
		data.series
			.map((s) => ({
				x: s.date,
				y: metric === 'e1rm' ? (s.e1rm != null ? disp(s.e1rm) : NaN) : metric === 'weight' ? (s.max_weight != null ? disp(s.max_weight) : NaN) : metric === 'volume' ? Math.round(toDisplay(s.volume, unit) ?? 0) : (s.top_reps ?? NaN),
				label: fmtDate(s.date, data.today),
				href: `/workouts/${s.workout_id}`
			}))
			.filter((p) => Number.isFinite(p.y))
	);

	// edit
	let editOpen = $state(false);
	let form = $state({ name: '', muscle_group: '', equipment: '', unilateral: false, notes: '' });
	function openEdit() {
		form = { name: ex.name, muscle_group: ex.muscle_group ?? '', equipment: ex.equipment ?? '', unilateral: ex.unilateral, notes: ex.notes ?? '' };
		editOpen = true;
	}
	async function saveEdit() {
		const r = await attempt(() =>
			api('PATCH', `/api/exercises/${ex.id}`, {
				name: form.name.trim(),
				muscle_group: form.muscle_group || null,
				equipment: form.equipment || null,
				unilateral: form.unilateral,
				notes: form.notes.trim() || null
			})
		);
		if (r !== undefined) {
			editOpen = false;
			await refreshAll();
		}
	}
	async function archive() {
		const r = await attempt(() => api('PATCH', `/api/exercises/${ex.id}`, { archived: !ex.archived_at }));
		if (r !== undefined) {
			toast(ex.archived_at ? 'Restored' : 'Archived — hidden from the picker');
			editOpen = false;
			await refreshAll();
		}
	}
	async function remove() {
		const r = await attempt(() => api('DELETE', `/api/exercises/${ex.id}`));
		if (r !== undefined) {
			toast('Exercise deleted');
			await goto('/exercises', { replace: true });
		}
	}
</script>

<PageHeader title={ex.name} large={false} back="/exercises" backLabel="Exercises" subtitle={[label(ex.muscle_group), label(ex.equipment), ex.unilateral ? 'Unilateral' : null].filter(Boolean).join(' · ') || null}>
	{#snippet actions()}<button type="button" class="btn btn-plain btn-sm" onclick={openEdit}>Edit</button>{/snippet}
</PageHeader>

{#if ex.notes}<p class="t-sub mt-2 text-label-2">{ex.notes}</p>{/if}

<div class="mt-4 grid grid-cols-3 gap-3">
	<div class="card p-3">
		<div class="t-cap text-label-2">{bodyweight ? 'Most reps' : 'Best e1RM'}</div>
		<div class="t-title tabular">{bodyweight ? (records.maxReps ?? '—') : records.bestE1rm ? fmtNumber(disp(records.bestE1rm)) : '—'}</div>
	</div>
	<div class="card p-3">
		<div class="t-cap text-label-2">Heaviest</div>
		<div class="t-title tabular">{records.maxWeight != null ? fmtNumber(disp(records.maxWeight)) : 'BW'}</div>
	</div>
	<div class="card p-3">
		<div class="t-cap text-label-2">Sessions</div>
		<div class="t-title tabular">{data.history.length}</div>
	</div>
</div>

<Section title="Progress" plain>
	<div class="card p-4">
		{#if !bodyweight}
			<Segmented
				bind:value={metric}
				size="sm"
				label="Metric"
				options={[
					{ value: 'e1rm', label: 'e1RM' },
					{ value: 'weight', label: 'Heaviest' },
					{ value: 'volume', label: 'Volume' },
					{ value: 'reps', label: 'Reps' }
				]}
			/>
		{/if}
		<div class="mt-4">
			<LineChart
				{points}
				xLabel={(x) => fmtShort(x)}
				format={(v) => (metric === 'volume' ? fmtCompact(v) : fmtNumber(v))}
				ariaLabel="{ex.name} {metric} over time"
			/>
		</div>
		<p class="t-cap mt-2 text-label-2">
			{metric === 'e1rm' ? `Estimated 1-rep max (${unit}), best set per session` : metric === 'weight' ? `Heaviest working set (${unit})` : metric === 'volume' ? `Weight × reps per session (${unit})` : 'Most reps in a set'}. Tap a point to open that workout.
		</p>
	</div>
</Section>

{#if ex.aliases.length}
	<p class="t-foot mt-4 px-4 text-label-2">Also known as: {ex.aliases.join(', ')}</p>
{/if}

<Section title="History">
	{#each data.history as h (h.workout_id + h.date)}
		<a href="/workouts/{h.workout_id}" class="pressable block px-4 py-2.5">
			<span class="flex items-center justify-between gap-2">
				<span class="font-medium">{fmtDate(h.date, data.today)}</span>
				<span class="t-foot flex items-center gap-1 text-label-2">{h.title}<Icon name="chevronRight" size={14} stroke={2.6} class="text-label-3" /></span>
			</span>
			<span class="t-foot block text-label-2 tabular">
				{h.sets
					.filter((s) => s.kind !== 'warmup')
					.map((s) => `${s.weight_kg != null ? fmtWeight(s.weight_kg, unit, { suffix: false }) : 'BW'}×${s.reps ?? '–'}`)
					.join('  ·  ')}
			</span>
		</a>
	{:else}
		<p class="t-sub px-4 py-4 text-label-2">Not logged yet.</p>
	{/each}
</Section>

<Sheet bind:open={editOpen} title="Edit exercise">
	<div class="space-y-3">
		<input class="field" placeholder="Name" bind:value={form.name} maxlength="100" aria-label="Name" />
		<select class="field" bind:value={form.muscle_group} aria-label="Muscle group">
			<option value="">Muscle group</option>
			{#each MUSCLE_GROUPS as g (g)}<option value={g}>{label(g)}</option>{/each}
		</select>
		<select class="field" bind:value={form.equipment} aria-label="Equipment">
			<option value="">Equipment</option>
			{#each EQUIPMENT as g (g)}<option value={g}>{label(g)}</option>{/each}
		</select>
		<div class="card flex min-h-11 items-center justify-between px-4"><span>Unilateral (one side at a time)</span><Toggle label="Unilateral" bind:checked={form.unilateral} /></div>
		<textarea class="field resize-none" rows="3" placeholder="Notes — seat height, grip, cues" bind:value={form.notes} maxlength="1000"></textarea>
	</div>
	<p class="t-foot mt-2 px-1 text-label-2">Renaming keeps the old name as an alias. To combine duplicates, use Select → Merge on the Exercises list.</p>
	<button type="button" class="btn btn-primary btn-block mt-4" disabled={!form.name.trim()} onclick={saveEdit}>Save</button>
	<div class="mt-3 grid grid-cols-2 gap-2">
		<button type="button" class="btn btn-gray" onclick={archive}>{ex.archived_at ? 'Restore' : 'Archive'}</button>
		<button type="button" class="btn btn-danger" disabled={data.history.length > 0} onclick={remove} title={data.history.length ? 'Has history — archive or merge instead' : ''}>Delete</button>
	</div>
</Sheet>
