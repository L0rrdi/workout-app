<script lang="ts">
	import Avatar from './Avatar.svelte';
	import Icon from './Icon.svelte';

	// Strava-style top bar: avatar (→ You) · title · search · notifications bell.
	let { title, user, unread = 0 }: { title: string; user: { name: string; picture: string | null }; unread?: number } = $props();
</script>

<svelte:head><title>{title} · Workout</title></svelte:head>

<header class="blur-bar pt-safe sticky top-0 z-30 -mx-4 border-b border-separator px-4">
	<div class="flex h-12 items-center gap-3">
		<a href="/you" aria-label="Your profile" class="md:hidden"><Avatar name={user.name} picture={user.picture} size={32} /></a>
		<h1 class="t-headline flex-1 text-[19px] md:text-[22px]">{title}</h1>
		<a href="/friends?search=1" class="rounded-full p-1.5 text-label hover:bg-fill" aria-label="Find people"><Icon name="search" size={24} /></a>
		<a href="/notifications" class="relative rounded-full p-1.5 text-label hover:bg-fill" aria-label="Notifications{unread ? ` (${unread} new)` : ''}">
			<Icon name="bell" size={24} />
			{#if unread}
				<span class="absolute top-0.5 right-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-white ring-2 ring-[var(--bg)] tabular">
					{unread > 9 ? '9+' : unread}
				</span>
			{/if}
		</a>
	</div>
</header>
