<script lang="ts">
	import Sheet from './Sheet.svelte';
	import Icon from './Icon.svelte';
	import { label, MUSCLE_GROUPS } from '#lib/domain/types.ts';

	type Item = { id: string; name: string; muscle_group: string | null; equipment: string | null; times?: number; last_date?: string | null };

	let {
		open = $bindable(false),
		catalog,
		multiple = true,
		title = 'Add exercises',
		onpick
	}: {
		open: boolean;
		catalog: Item[];
		multiple?: boolean;
		title?: string;
		/** Picked catalog items, plus new names typed by the user (id = null). */
		onpick: (items: { id: string | null; name: string }[]) => void;
	} = $props();

	let q = $state('');
	let group = $state<string>('all');
	let picked = $state<{ id: string | null; name: string }[]>([]);

	$effect(() => {
		if (open) {
			q = '';
			group = 'all';
			picked = [];
		}
	});

	const groups = $derived(['all', 'recent', ...MUSCLE_GROUPS.filter((g) => catalog.some((c) => c.muscle_group === g))]);

	const list = $derived.by(() => {
		const query = q.trim().toLowerCase();
		let items = catalog.filter((c) => !query || c.name.toLowerCase().includes(query));
		if (group === 'recent') items = items.filter((c) => c.last_date).sort((a, b) => (b.last_date ?? '').localeCompare(a.last_date ?? ''));
		else if (group !== 'all') items = items.filter((c) => c.muscle_group === group);
		else if (query) items = items.sort((a, b) => Number(!a.name.toLowerCase().startsWith(query)) - Number(!b.name.toLowerCase().startsWith(query)) || (b.times ?? 0) - (a.times ?? 0));
		return items.slice(0, 200);
	});

	const exact = $derived(catalog.some((c) => c.name.toLowerCase() === q.trim().toLowerCase()));

	function toggle(item: { id: string | null; name: string }) {
		if (!multiple) {
			onpick([item]);
			open = false;
			return;
		}
		const i = picked.findIndex((p) => (item.id ? p.id === item.id : p.name === item.name));
		if (i >= 0) picked.splice(i, 1);
		else picked.push(item);
	}

	function add() {
		if (picked.length) onpick(picked);
		open = false;
	}
</script>

<Sheet bind:open {title} full>
	{#snippet actions()}
		{#if multiple}
			<button type="button" class="btn btn-plain btn-sm font-semibold" disabled={!picked.length} onclick={add}>
				Add{picked.length ? ` (${picked.length})` : ''}
			</button>
		{:else}
			<button type="button" class="btn btn-plain btn-sm" onclick={() => (open = false)}>Cancel</button>
		{/if}
	{/snippet}

	<div class="sticky top-0 z-10 -mx-4 bg-bg px-4 pb-2">
		<label class="flex items-center gap-2 rounded-[10px] bg-fill px-2.5">
			<Icon name="search" size={18} class="text-label-2" />
			<input
				class="w-full bg-transparent py-2 outline-none placeholder:text-label-2"
				placeholder="Search or create"
				bind:value={q}
				autocomplete="off"
				enterkeyhint="done"
			/>
		</label>
		<div class="-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
			{#each groups as g (g)}
				<button
					type="button"
					onclick={() => (group = g)}
					class="t-foot shrink-0 rounded-full px-3 py-1 font-medium {group === g ? 'bg-label text-[var(--bg)]' : 'bg-fill text-label'}"
				>
					{g === 'all' ? 'All' : g === 'recent' ? 'Recent' : label(g)}
				</button>
			{/each}
		</div>
	</div>

	<div class="group mt-1">
		{#if q.trim() && !exact}
			<button type="button" class="pressable flex min-h-11 w-full items-center gap-3 px-4 text-left" onclick={() => toggle({ id: null, name: q.trim() })}>
				<span class="flex h-7 w-7 items-center justify-center rounded-full bg-accent-soft text-accent"><Icon name="plus" size={16} stroke={2.6} /></span>
				<span class="flex-1 py-2.5">Create "<b>{q.trim()}</b>"</span>
				{#if picked.some((p) => !p.id && p.name === q.trim())}<Icon name="check" class="text-accent" />{/if}
			</button>
		{/if}
		{#each list as c (c.id)}
			{@const on = picked.some((p) => p.id === c.id)}
			<button type="button" class="pressable flex min-h-11 w-full items-center gap-3 px-4 text-left" onclick={() => toggle({ id: c.id, name: c.name })}>
				<span class="min-w-0 flex-1 py-2">
					<span class="block truncate">{c.name}</span>
					{#if c.muscle_group || c.equipment}
						<span class="t-foot block text-label-2">{[label(c.muscle_group), label(c.equipment)].filter(Boolean).join(' · ')}</span>
					{/if}
				</span>
				{#if c.times}<span class="t-foot text-label-3 tabular">{c.times}×</span>{/if}
				<span class="flex h-6 w-6 items-center justify-center rounded-full {on ? 'bg-accent text-white' : 'border-[1.5px] border-label-3'}">
					{#if on}<Icon name="check" size={14} stroke={3} />{/if}
				</span>
			</button>
		{:else}
			{#if !q.trim()}<p class="t-sub px-4 py-6 text-center text-label-2">No exercises yet. Type a name to create one.</p>{/if}
		{/each}
	</div>
</Sheet>
