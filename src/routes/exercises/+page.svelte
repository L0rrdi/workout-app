<script lang="ts">
	import { goto, refreshAll } from '$app/navigation';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import Empty from '#lib/ui/Empty.svelte';
	import { api } from '#lib/client/api.ts';
	import { attempt, toast } from '#lib/client/toast.svelte.ts';
	import { fmtDate } from '#lib/domain/dates.ts';
	import { fmtNumber, round, toDisplay } from '#lib/domain/units.ts';
	import { label, MUSCLE_GROUPS } from '#lib/domain/types.ts';

	let { data } = $props();
	const unit = $derived(data.user!.unit);

	let q = $state('');
	let sort = $state<'name' | 'muscle' | 'recent'>('name');
	let selecting = $state(false);
	let selected = $state<string[]>([]);

	const filtered = $derived(data.exercises.filter((e) => !q.trim() || e.name.toLowerCase().includes(q.trim().toLowerCase())));
	const groups = $derived.by(() => {
		if (sort === 'recent') {
			return [{ key: 'Recently trained', items: [...filtered].sort((a, b) => (b.last_date ?? '').localeCompare(a.last_date ?? '')) }];
		}
		if (sort === 'muscle') {
			const order = [...MUSCLE_GROUPS, null];
			return order
				.map((g) => ({ key: g ? label(g) : 'Unassigned', items: filtered.filter((e) => (e.muscle_group ?? null) === g) }))
				.filter((g) => g.items.length);
		}
		const m = new Map<string, typeof filtered>();
		for (const e of filtered) {
			const k = /[a-z]/i.test(e.name[0]) ? e.name[0].toUpperCase() : '#';
			(m.get(k) ?? m.set(k, []).get(k)!).push(e);
		}
		return [...m.entries()].map(([key, items]) => ({ key, items }));
	});

	function toggle(id: string) {
		const i = selected.indexOf(id);
		if (i >= 0) selected.splice(i, 1);
		else selected.push(id);
	}

	// merge
	let mergeOpen = $state(false);
	let target = $state<string | null>(null);
	type Preview = { target: { id: string; name: string }; sources: { id: string; name: string; workouts: number; templates: number }[] };
	let preview = $state<Preview | null>(null);
	const selectedItems = $derived(data.exercises.filter((e) => selected.includes(e.id)));

	async function pickTarget(id: string) {
		target = id;
		preview = null;
		const r = await attempt(() => api<{ preview: Preview }>('POST', '/api/exercises/merge', { source_ids: selected, target_id: id }));
		if (r) preview = r.preview;
	}

	async function merge() {
		if (!target) return;
		const r = await attempt(() => api('POST', '/api/exercises/merge', { source_ids: selected, target_id: target, confirm: true }));
		if (r) {
			toast(`Merged into ${preview?.target.name}`, 'success');
			mergeOpen = false;
			selecting = false;
			selected = [];
			await refreshAll();
		}
	}

	// create
	let createOpen = $state(false);
	let newName = $state('');
	let newGroup = $state<string>('');
	async function create() {
		const r = await attempt(() => api<{ id: string }>('POST', '/api/exercises', { name: newName.trim(), muscle_group: newGroup || null }));
		if (r) {
			createOpen = false;
			newName = '';
			await goto(`/exercises/${r.id}`);
		}
	}
</script>

<PageHeader title="Exercises" back="/progress" backLabel="Progress">
	{#snippet actions()}
		{#if selecting}
			<button type="button" class="btn btn-plain btn-sm" onclick={() => ((selecting = false), (selected = []))}>Cancel</button>
		{:else}
			<button type="button" class="btn btn-plain btn-sm" onclick={() => (selecting = true)}>Select</button>
			<button type="button" class="rounded-full p-1.5 text-accent hover:bg-fill" aria-label="New exercise" onclick={() => (createOpen = true)}><Icon name="plus" size={24} stroke={2.4} /></button>
		{/if}
	{/snippet}
</PageHeader>

<label class="mt-3 flex items-center gap-2 rounded-[10px] bg-fill px-2.5">
	<Icon name="search" size={18} class="text-label-2" />
	<input class="w-full bg-transparent py-2 outline-none placeholder:text-label-2" placeholder="Search {data.exercises.length} exercises" bind:value={q} type="search" />
</label>
<div class="mt-3">
	<Segmented
		bind:value={sort}
		size="sm"
		label="Sort"
		options={[
			{ value: 'name', label: 'A–Z' },
			{ value: 'muscle', label: 'Muscle' },
			{ value: 'recent', label: 'Recent' }
		]}
	/>
</div>

{#if data.exercises.length === 0}
	<Empty title="No exercises yet" text="Exercises appear here as you log them." />
{/if}

{#each groups as g (g.key)}
	<section class="mt-6">
		<h2 class="t-section mb-1.5 px-4">{g.key}</h2>
		<div class="group">
			{#each g.items as e (e.id)}
				{@const on = selected.includes(e.id)}
				<svelte:element
					this={selecting ? 'button' : 'a'}
					href={selecting ? undefined : `/exercises/${e.id}`}
					type={selecting ? 'button' : undefined}
					onclick={selecting ? () => toggle(e.id) : undefined}
					class="pressable flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left"
					style={selecting ? '--inset:52px' : ''}
					role={selecting ? 'checkbox' : undefined}
					aria-checked={selecting ? on : undefined}
				>
					{#if selecting}
						<span class="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full {on ? 'bg-accent text-white' : 'border-[1.5px] border-label-3'}">
							{#if on}<Icon name="check" size={13} stroke={3} />{/if}
						</span>
					{/if}
					<span class="min-w-0 flex-1">
						<span class="block truncate {e.archived_at ? 'text-label-2' : ''}">{e.name}{e.archived_at ? ' (archived)' : ''}</span>
						<span class="t-foot block truncate text-label-2">
							{[e.muscle_group ? label(e.muscle_group) : null, e.times ? `${e.times} session${e.times === 1 ? '' : 's'}` : 'Never logged', e.last_date ? fmtDate(e.last_date, data.today) : null]
								.filter(Boolean)
								.join(' · ')}
						</span>
					</span>
					{#if e.best_e1rm}<span class="t-sub text-label-2 tabular">{fmtNumber(round(toDisplay(e.best_e1rm, unit)!, 1))}</span>{/if}
					{#if !selecting}<Icon name="chevronRight" size={16} stroke={2.6} class="text-label-3" />{/if}
				</svelte:element>
			{/each}
		</div>
	</section>
{/each}

<p class="t-foot mt-6 px-4 text-center text-label-2">
	<a href={data.archived ? '/exercises' : '/exercises?archived'} class="text-accent">{data.archived ? 'Hide archived' : 'Show archived'}</a>
</p>

{#if selecting}
	<div class="blur-bar pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-separator md:left-60">
		<div class="mx-auto flex max-w-2xl items-center justify-between px-4 py-2.5">
			<span class="t-sub text-label-2">{selected.length} selected</span>
			<button type="button" class="btn btn-primary btn-sm" disabled={selected.length < 2} onclick={() => ((target = null), (preview = null), (mergeOpen = true))}>
				<Icon name="merge" size={18} /> Merge
			</button>
		</div>
	</div>
{/if}

<Sheet bind:open={mergeOpen} title="Merge exercises">
	<p class="t-sub mb-3 px-1 text-label-2">Pick the exercise to keep. All history and routines move to it; the other names become aliases.</p>
	<div class="group">
		{#each selectedItems as e (e.id)}
			<button type="button" class="pressable flex min-h-11 w-full items-center justify-between gap-3 px-4 text-left" onclick={() => pickTarget(e.id)}>
				<span class="min-w-0 flex-1 py-2"><span class="block truncate">{e.name}</span><span class="t-foot text-label-2">{e.times} sessions</span></span>
				{#if target === e.id}<Icon name="check" class="text-accent" />{/if}
			</button>
		{/each}
	</div>
	{#if preview}
		<p class="t-sub mt-4 px-1">
			Keep <b>{preview.target.name}</b>. Moves {preview.sources.reduce((n, s) => n + s.workouts, 0)} logged exercise entries and
			{preview.sources.reduce((n, s) => n + s.templates, 0)} routine entries, then removes {preview.sources.map((s) => `“${s.name}”`).join(', ')}.
		</p>
		<button type="button" class="btn btn-primary btn-block mt-4" onclick={merge}>Merge {preview.sources.length + 1} exercises</button>
	{/if}
</Sheet>

<Sheet bind:open={createOpen} title="New exercise">
	<div class="space-y-3">
		<input class="field" placeholder="Name" bind:value={newName} maxlength="100" />
		<select class="field" bind:value={newGroup} aria-label="Muscle group">
			<option value="">Muscle group (optional)</option>
			{#each MUSCLE_GROUPS as g (g)}<option value={g}>{label(g)}</option>{/each}
		</select>
	</div>
	<button type="button" class="btn btn-primary btn-block mt-5" disabled={!newName.trim()} onclick={create}>Create</button>
</Sheet>
