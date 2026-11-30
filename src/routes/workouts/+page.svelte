<script lang="ts">
	import { goto } from '$app/navigation';
	import YouHeader from '#lib/ui/YouHeader.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Empty from '#lib/ui/Empty.svelte';
	import WorkoutRow from '#lib/ui/WorkoutRow.svelte';
	import { api } from '#lib/client/api.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';
	import { fmtMonth } from '#lib/domain/dates.ts';
	import type { WorkoutSummary } from '#lib/domain/types.ts';

	let { data } = $props();

	// svelte-ignore state_referenced_locally
	let q = $state(data.q);
	let extra = $state<WorkoutSummary[]>([]);
	let done = $state(false);
	let loading = $state(false);
	let timer: ReturnType<typeof setTimeout>;

	const all = $derived([...data.workouts, ...extra]);
	const months = $derived.by(() => {
		const groups: { month: string; items: WorkoutSummary[] }[] = [];
		for (const w of all) {
			const m = w.date.slice(0, 7);
			if (groups.at(-1)?.month !== m) groups.push({ month: m, items: [] });
			groups.at(-1)!.items.push(w);
		}
		return groups;
	});

	$effect(() => {
		void data.workouts;
		extra = [];
		done = data.workouts.length < 60;
	});

	function search() {
		clearTimeout(timer);
		timer = setTimeout(() => goto(q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '?', { reset: false, replace: true }), 250);
	}

	async function more() {
		loading = true;
		const r = await attempt(() => api<WorkoutSummary[]>('GET', `/api/workouts?limit=60&offset=${all.length}${q ? `&q=${encodeURIComponent(q)}` : ''}`));
		loading = false;
		if (r) {
			extra = [...extra, ...r];
			done = r.length < 60;
		}
	}
</script>

<YouHeader active="activities" user={data.user!} pendingRequests={data.pendingRequests} />

<div class="mt-3 flex items-center justify-between">
	<span class="t-foot text-label-2">{all.length}{done ? '' : '+'} workouts</span>
	<a href="/workouts/new?mode=log" class="btn btn-plain btn-sm -mr-2">Log past workout</a>
</div>

<label class="mt-1 flex items-center gap-2 rounded-[10px] bg-fill px-2.5">
	<Icon name="search" size={18} class="text-label-2" />
	<input class="w-full bg-transparent py-2 outline-none placeholder:text-label-2" placeholder="Search workouts, exercises, notes" bind:value={q} oninput={search} type="search" />
</label>

{#if all.length === 0}
	{#if data.q}
		<Empty icon="search" title="No results" text={`Nothing matches "${data.q}".`} />
	{:else}
		<Empty title="No workouts yet" text="Start one now, or log a session you've already done.">
			<a href="/workouts/new" class="btn btn-primary">Start workout</a>
		</Empty>
	{/if}
{:else}
	{#each months as m (m.month)}
		<section class="mt-6">
			<h2 class="t-section mb-1.5 flex justify-between px-4">
				<span>{fmtMonth(m.month + '-01')}</span><span class="normal-case">{m.items.length}</span>
			</h2>
			<div class="group">
				{#each m.items as w (w.id)}<WorkoutRow {w} unit={data.user!.unit} />{/each}
			</div>
		</section>
	{/each}
	{#if !done}
		<button type="button" class="btn btn-gray btn-block mt-4" onclick={more} disabled={loading}>{loading ? 'Loading…' : 'Show more'}</button>
	{/if}
{/if}
