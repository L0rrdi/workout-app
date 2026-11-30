<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Section from '#lib/ui/Section.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import Row from '#lib/ui/Row.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import NumberField from '#lib/ui/NumberField.svelte';
	import BarChart from '#lib/ui/charts/BarChart.svelte';
	import LineChart from '#lib/ui/charts/LineChart.svelte';
	import Heatmap from '#lib/ui/charts/Heatmap.svelte';
	import { api } from '#lib/client/api.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { fmtDate, fmtShort } from '#lib/domain/dates.ts';
	import { fmtCompact, fmtDuration, fmtNumber, fromDisplay, round, toDisplay } from '#lib/domain/units.ts';
	import { label } from '#lib/domain/types.ts';

	let { data } = $props();
	const unit = $derived(data.user!.unit);
	const conv = (kg: number) => (unit === 'lbs' ? kg / 0.45359237 : kg);

	let metric = $state<'volume' | 'sets' | 'workouts' | 'time'>('volume');
	let range = $state<12 | 26>(12);
	const bars = $derived(
		data.weeks.slice(-range).map((w) => ({
			x: w.week,
			y: metric === 'volume' ? Math.round(conv(w.volume_kg)) : metric === 'sets' ? w.sets : metric === 'workouts' ? w.workouts : Math.round(w.duration_s / 60),
			label: `Week of ${fmtShort(w.week)}`
		}))
	);
	const fmtMetric = $derived((v: number) => (metric === 'volume' ? `${fmtCompact(v)}${v ? ` ${unit}` : ''}` : metric === 'time' ? fmtDuration(v * 60) : fmtNumber(v)));

	const muscleMax = $derived(Math.max(1, ...data.muscles.map((m) => m.sets)));

	// body weight
	let bwOpen = $state(false);
	let bwValue = $state<number | null>(null);
	// svelte-ignore state_referenced_locally
	let bwDate = $state(data.today);
	const bwPoints = $derived(data.bodyWeights.map((b) => ({ x: b.date, y: toDisplay(b.weight_kg, unit)!, label: fmtDate(b.date, data.today) })));
	const bwLast = $derived(data.bodyWeights.at(-1));
	const bwFirst30 = $derived(data.bodyWeights.find((b) => b.date >= data.today.slice(0, 8) + '01'));

	async function saveBw() {
		const kg = fromDisplay(bwValue, unit);
		if (kg == null) return;
		const r = await attempt(() => api('POST', '/api/body-weight', { date: bwDate, weight_kg: kg }), 'Weight logged');
		if (r) {
			bwOpen = false;
			bwValue = null;
			await refreshAll();
		}
	}
</script>

<PageHeader title="Progress">
	{#snippet actions()}<a href="/exercises" class="btn btn-plain btn-sm">Exercises</a>{/snippet}
</PageHeader>

<div class="mt-4 grid grid-cols-2 gap-3">
	<div class="card p-3.5">
		<div class="t-foot text-label-2">This week</div>
		<div class="t-title">{data.totals.week.workouts} <span class="t-sub text-label-2">workout{data.totals.week.workouts === 1 ? '' : 's'}</span></div>
	</div>
	<div class="card p-3.5">
		<div class="t-foot text-label-2">Week streak</div>
		<div class="t-title">{data.streak} <span class="t-sub text-label-2">week{data.streak === 1 ? '' : 's'}</span></div>
	</div>
	<div class="card p-3.5">
		<div class="t-foot text-label-2">Volume this month</div>
		<div class="t-title">{fmtCompact(conv(data.totals.month.volume_kg))} <span class="t-sub text-label-2">{unit}</span></div>
	</div>
	<div class="card p-3.5">
		<div class="t-foot text-label-2">All time</div>
		<div class="t-title">{data.totals.all.workouts} <span class="t-sub text-label-2">workouts</span></div>
	</div>
</div>

<Section title="Weekly" plain>
	<div class="card p-4">
		<Segmented
			bind:value={metric}
			size="sm"
			label="Metric"
			options={[
				{ value: 'volume', label: 'Volume' },
				{ value: 'sets', label: 'Sets' },
				{ value: 'workouts', label: 'Workouts' },
				{ value: 'time', label: 'Time' }
			]}
		/>
		<div class="mt-4">
			<BarChart {bars} format={fmtMetric} xLabel={(x) => fmtShort(x)} ariaLabel="Weekly {metric}" />
		</div>
		<div class="mt-3 flex justify-end">
			<Segmented
				bind:value={range}
				size="sm"
				label="Range"
				options={[
					{ value: 12, label: '12 weeks' },
					{ value: 26, label: '6 months' }
				]}
			/>
		</div>
	</div>
</Section>

<Section title="Consistency" plain>
	<div class="card p-4"><Heatmap days={data.activity} today={data.today} weeks={26} /></div>
</Section>

<Section title="Sets per muscle · last 30 days" plain footer={data.muscles.some((m) => m.muscle_group === 'unassigned') ? 'Give exercises a muscle group in Exercises to fill this in (or ask Claude to sort them).' : null}>
	<div class="card space-y-2.5 p-4">
		{#each data.muscles as m (m.muscle_group)}
			<div class="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3">
				<span class="t-sub truncate {m.muscle_group === 'unassigned' ? 'text-label-2 italic' : ''}">{m.muscle_group === 'unassigned' ? 'Unassigned' : label(m.muscle_group)}</span>
				<span class="h-2 rounded-full bg-fill"><span class="block h-2 rounded-full" style="width:{(m.sets / muscleMax) * 100}%;background:{m.muscle_group === 'unassigned' ? 'var(--label-3)' : 'var(--blue)'}"></span></span>
				<span class="t-sub text-right text-label-2 tabular">{m.sets}</span>
			</div>
		{:else}
			<p class="t-sub text-label-2">No sets in the last 30 days.</p>
		{/each}
	</div>
</Section>

<Section title="Top lifts · last 90 days">
	{#each data.lifts as l (l.exercise_id)}
		<Row href="/exercises/{l.exercise_id}" label={l.name} sub="{l.sessions} session{l.sessions === 1 ? '' : 's'}" value={l.best_e1rm ? `${fmtNumber(round(toDisplay(l.best_e1rm, unit)!, 1))} ${unit} e1RM` : null} />
	{:else}
		<p class="t-sub px-4 py-4 text-label-2">Log some workouts to see your top lifts.</p>
	{/each}
</Section>

<Section title="Body weight" plain>
	{#snippet action()}<button type="button" class="btn btn-plain btn-sm -mr-2" onclick={() => (bwOpen = true)}>Log weight</button>{/snippet}
	<div class="card p-4">
		{#if bwLast}
			<div class="mb-3 flex items-baseline gap-2">
				<span class="t-title tabular">{fmtNumber(toDisplay(bwLast.weight_kg, unit)!)} {unit}</span>
				{#if bwFirst30 && bwFirst30.id !== bwLast.id}
					{@const d = toDisplay(bwLast.weight_kg - bwFirst30.weight_kg, unit)!}
					<span class="t-foot text-label-2">{d > 0 ? '+' : ''}{fmtNumber(round(d, 1))} {unit} this month</span>
				{/if}
			</div>
			<LineChart points={bwPoints} xLabel={(x) => fmtShort(x)} format={(v) => fmtNumber(round(v, 1))} ariaLabel="Body weight over time" />
		{:else}
			<p class="t-sub text-label-2">Track your body weight to see the trend here.</p>
			<button type="button" class="btn btn-tinted btn-sm mt-3" onclick={() => (bwOpen = true)}>Log weight</button>
		{/if}
	</div>
</Section>

<Sheet bind:open={bwOpen} title="Log body weight">
	<div class="group">
		<label class="flex min-h-11 items-center justify-between gap-3 px-4">
			<span>Date</span><input type="date" class="cell-input text-label-2" bind:value={bwDate} max={data.today} />
		</label>
		<label class="flex min-h-11 items-center justify-between gap-3 px-4">
			<span>Weight</span>
			<span class="flex items-center gap-1 text-label-2"><NumberField bind:value={bwValue} class="cell-input w-20" placeholder="0.0" label="Weight" onenter={saveBw} /> {unit}</span>
		</label>
	</div>
	<button type="button" class="btn btn-primary btn-block mt-5" disabled={bwValue == null} onclick={saveBw}>Save</button>
</Sheet>
