<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Section from '#lib/ui/Section.svelte';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import { api } from '#lib/client/api.ts';
	import { attempt, toast } from '#lib/client/toast.svelte.ts';

	let { data } = $props();

	type Result = { id: string; name: string; picture: string | null; relation: 'none' | 'requested' | 'incoming' | 'friends'; friendship_id: string | null };
	let q = $state('');
	let searchEl = $state<HTMLInputElement | null>(null);
	onMount(() => {
		if (page.url.searchParams.has('search')) searchEl?.focus();
	});
	let results = $state<Result[]>([]);
	let searching = $state(false);
	let timer: ReturnType<typeof setTimeout>;

	function onInput() {
		clearTimeout(timer);
		if (q.trim().length < 2) {
			results = [];
			return;
		}
		timer = setTimeout(async () => {
			searching = true;
			results = (await attempt(() => api<Result[]>('GET', `/api/users/search?q=${encodeURIComponent(q.trim())}`))) ?? [];
			searching = false;
		}, 250);
	}

	async function add(r: Result) {
		const res = await attempt(() => api<{ status: string }>('POST', '/api/friends', { user_id: r.id }));
		if (!res) return;
		r.relation = res.status === 'accepted' ? 'friends' : 'requested';
		toast(res.status === 'accepted' ? `You and ${r.name} are friends` : 'Request sent');
		await refreshAll();
	}
	async function accept(id: string) {
		if (await attempt(() => api('PUT', `/api/friends/${id}`))) await refreshAll();
	}
	async function remove(id: string) {
		if (await attempt(() => api('DELETE', `/api/friends/${id}`))) {
			confirmOpen = false;
			await refreshAll();
		}
	}
	let confirmId = $state<string | null>(null);
	let confirmOpen = $state(false);
	$effect(() => {
		if (!confirmOpen) confirmId = null;
	});
	const confirmName = $derived(data.friends.find((f) => f.friendship_id === confirmId)?.name ?? '');
</script>

<PageHeader title="Friends" />

<label class="mt-3 flex items-center gap-2 rounded-[10px] bg-fill px-2.5">
	<Icon name="search" size={18} class="text-label-2" />
	<input class="w-full bg-transparent py-2 outline-none placeholder:text-label-2" placeholder="Search by name or exact email" bind:value={q} bind:this={searchEl} oninput={onInput} type="search" autocomplete="off" />
</label>

{#if q.trim().length >= 2}
	<Section title={searching ? 'Searching…' : 'Results'}>
		{#each results as r (r.id)}
			<div class="flex items-center gap-3 px-4 py-2" style="--inset:64px">
				<a href="/u/{r.id}"><Avatar name={r.name} picture={r.picture} size={36} /></a>
				<a href="/u/{r.id}" class="min-w-0 flex-1 truncate">{r.name}</a>
				{#if r.relation === 'none'}
					<button type="button" class="btn btn-tinted btn-sm" onclick={() => add(r)}>Add</button>
				{:else if r.relation === 'incoming'}
					<button type="button" class="btn btn-primary btn-sm" onclick={() => r.friendship_id && accept(r.friendship_id)}>Accept</button>
				{:else}
					<span class="t-foot text-label-2">{r.relation === 'friends' ? 'Friends' : 'Requested'}</span>
				{/if}
			</div>
		{:else}
			{#if !searching}<p class="t-sub px-4 py-4 text-label-2">No one found.</p>{/if}
		{/each}
	</Section>
{/if}

{#if data.incoming.length}
	<Section title="Requests">
		{#each data.incoming as p (p.friendship_id)}
			<div class="flex items-center gap-3 px-4 py-2" style="--inset:64px">
				<a href="/u/{p.id}"><Avatar name={p.name} picture={p.picture} size={36} /></a>
				<span class="min-w-0 flex-1 truncate">{p.name}</span>
				<button type="button" class="btn btn-primary btn-sm" onclick={() => accept(p.friendship_id)}>Accept</button>
				<button type="button" class="btn btn-gray btn-sm" onclick={() => remove(p.friendship_id)}>Decline</button>
			</div>
		{/each}
	</Section>
{/if}

<Section title="Friends · {data.friends.length}">
	{#each data.friends as p (p.friendship_id)}
		<div class="flex items-center gap-3 px-4 py-2" style="--inset:64px">
			<a href="/u/{p.id}"><Avatar name={p.name} picture={p.picture} size={36} /></a>
			<a href="/u/{p.id}" class="min-w-0 flex-1 truncate">{p.name}</a>
			<button type="button" class="rounded-full p-1.5 text-label-2 hover:bg-fill" aria-label="Options for {p.name}" onclick={() => ((confirmId = p.friendship_id), (confirmOpen = true))}><Icon name="more" stroke={3} /></button>
		</div>
	{:else}
		<p class="t-sub px-4 py-4 text-label-2">Search for people above to add friends. Friends see the workouts you share.</p>
	{/each}
</Section>

{#if data.outgoing.length}
	<Section title="Sent">
		{#each data.outgoing as p (p.friendship_id)}
			<div class="flex items-center gap-3 px-4 py-2" style="--inset:64px">
				<Avatar name={p.name} picture={p.picture} size={36} />
				<span class="min-w-0 flex-1 truncate">{p.name}</span>
				<button type="button" class="btn btn-plain btn-sm" onclick={() => remove(p.friendship_id)}>Cancel</button>
			</div>
		{/each}
	</Section>
{/if}

<Sheet bind:open={confirmOpen} title={confirmName}>
	<button type="button" class="btn btn-danger btn-block" onclick={() => confirmId && remove(confirmId)}>Unfriend</button>
	<button type="button" class="btn btn-gray btn-block mt-2" onclick={() => (confirmOpen = false)}>Cancel</button>
</Sheet>
