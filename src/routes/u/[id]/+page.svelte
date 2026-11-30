<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import ProfileHeader from '#lib/ui/ProfileHeader.svelte';
	import FeedCard from '#lib/ui/FeedCard.svelte';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Empty from '#lib/ui/Empty.svelte';
	import { api } from '#lib/client/api.ts';
	import { attempt } from '#lib/client/toast.svelte.ts';

	let { data } = $props();
	// svelte-ignore state_referenced_locally
	let items = $state(data.items);
	$effect(() => {
		items = data.items;
	});

	async function add() {
		const r = await attempt(() => api('POST', '/api/friends', { user_id: data.profile.id }));
		if (r) await refreshAll();
	}
	async function accept() {
		const r = await attempt(() => api('PUT', `/api/friends/${data.rel.friendship_id}`));
		if (r) await refreshAll();
	}
	async function remove() {
		const r = await attempt(() => api('DELETE', `/api/friends/${data.rel.friendship_id}`));
		if (r) await refreshAll();
	}
</script>

<PageHeader title={data.profile.name} large={false} back="/friends" backLabel="Friends" />

{#if data.canSee && data.totals}
	<ProfileHeader name={data.profile.name} picture={data.profile.picture} bio={data.profile.bio} totals={data.totals} streak={data.streak} activity={data.activity} today={data.today} unit={data.user!.unit} />
	{#if data.rel.relation === 'friends'}
		<div class="mt-3 flex justify-center"><button type="button" class="btn btn-gray btn-sm" onclick={remove}>Unfriend</button></div>
	{/if}
	<h2 class="t-section mt-7 mb-1.5 px-4">Shared workouts</h2>
	<div class="space-y-3">
		{#each items as _, i (items[i].id)}
			<FeedCard bind:item={items[i]} unit={data.user!.unit} today={data.today} />
		{:else}
			<p class="t-sub px-4 text-label-2">Nothing shared yet.</p>
		{/each}
	</div>
{:else}
	<div class="mt-6 flex flex-col items-center text-center">
		<Avatar name={data.profile.name} picture={data.profile.picture} size={84} />
		<h1 class="t-title mt-3">{data.profile.name}</h1>
	</div>
	<Empty icon="lock" title="Friends only" text="Become friends to see {data.profile.name.split(' ')[0]}'s workouts.">
		{#if data.rel.relation === 'none'}
			<button type="button" class="btn btn-primary" onclick={add}>Add friend</button>
		{:else if data.rel.relation === 'requested'}
			<button type="button" class="btn btn-gray" onclick={remove}>Cancel request</button>
		{:else if data.rel.relation === 'incoming'}
			<button type="button" class="btn btn-primary" onclick={accept}>Accept request</button>
		{/if}
	</Empty>
{/if}
