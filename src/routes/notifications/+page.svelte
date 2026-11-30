<script lang="ts">
	import { onMount } from 'svelte';
	import { invalidate } from '$app/navigation';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Empty from '#lib/ui/Empty.svelte';
	import { timeAgo } from '#lib/domain/dates.ts';

	let { data } = $props();

	// Clear the bell badge (layout data) now that the list has been seen.
	onMount(() => {
		if (data.unread) invalidate('app:unread');
	});
</script>

<PageHeader title="Notifications" large={false} back="/" backLabel="Home" />

{#if data.items.length === 0}
	<Empty icon="bell" title="No notifications" text="Kudos, comments and friend requests show up here." />
{:else}
	<div class="group mt-4">
		{#each data.items as n, i (i)}
			<a
				href={n.type === 'request' ? '/friends' : `/workouts/${n.workout_id}${n.type === 'comment' ? '#comments' : ''}`}
				class="pressable flex items-start gap-3 px-4 py-3 {n.unread ? 'bg-accent-soft/40' : ''}"
				style="--inset:66px"
			>
				<span class="relative shrink-0">
					<Avatar name={n.user.name} picture={n.user.picture} size={38} />
					<span
						class="absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full text-white ring-2 ring-[var(--surface)]
							{n.type === 'kudos' ? 'bg-accent' : n.type === 'comment' ? 'bg-blue' : 'bg-green'}"
					>
						<Icon name={n.type === 'kudos' ? 'heart' : n.type === 'comment' ? 'comment' : 'people'} size={11} stroke={2.6} filled={n.type === 'kudos'} />
					</span>
				</span>
				<span class="min-w-0 flex-1">
					<span class="t-sub block">
						<b>{n.user.name}</b>
						{#if n.type === 'kudos'}gave you kudos on <b>{n.workout_title}</b>
						{:else if n.type === 'comment'}commented on <b>{n.workout_title}</b>
						{:else}sent you a friend request{/if}
					</span>
					{#if n.body}<span class="t-sub mt-0.5 line-clamp-2 block text-label-2">“{n.body}”</span>{/if}
					<span class="t-cap text-label-2">{timeAgo(n.created_at)}</span>
				</span>
				{#if n.unread}<span class="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent" aria-label="New"></span>{/if}
			</a>
		{/each}
	</div>
{/if}
