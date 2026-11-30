<script lang="ts">
	import HomeHeader from '#lib/ui/HomeHeader.svelte';
	import FeedCard from '#lib/ui/FeedCard.svelte';
	import Empty from '#lib/ui/Empty.svelte';
	import Icon from '#lib/ui/Icon.svelte';

	let { data } = $props();
	// svelte-ignore state_referenced_locally
	let items = $state(data.items);
	$effect(() => {
		items = data.items;
	});
</script>

<HomeHeader title="Home" user={data.user!} unread={data.unread} />

{#if data.friendCount === 0}
	<a href="/friends?search=1" class="card pressable mt-4 flex items-center gap-3 p-4">
		<span class="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent"><Icon name="people" /></span>
		<span class="flex-1">
			<span class="block font-semibold">Find your friends</span>
			<span class="t-foot text-label-2">See their workouts here and cheer them on.</span>
		</span>
		<Icon name="chevronRight" size={16} stroke={2.6} class="text-label-3" />
	</a>
{/if}

{#if items.length === 0}
	<Empty icon="home" title="Nothing here yet" text="Your workouts and the ones friends share show up here.">
		<a href="/workouts/new" class="btn btn-primary">Record a workout</a>
	</Empty>
{:else}
	<div class="mt-4 space-y-3">
		{#each items as _, i (items[i].id)}
			<FeedCard bind:item={items[i]} unit={data.user!.unit} today={data.today} />
		{/each}
	</div>
{/if}
