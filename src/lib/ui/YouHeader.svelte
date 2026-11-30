<script lang="ts">
	import Avatar from './Avatar.svelte';
	import Icon from './Icon.svelte';

	// Strava-style "You" header: profile row + Progress | Activities tabs.
	let {
		active,
		user,
		pendingRequests = 0
	}: { active: 'progress' | 'activities'; user: { name: string; picture: string | null }; pendingRequests?: number } = $props();

	const tabs = [
		{ key: 'progress', label: 'Progress', href: '/you' },
		{ key: 'activities', label: 'Activities', href: '/workouts' }
	] as const;
</script>

<svelte:head><title>{active === 'progress' ? 'Progress' : 'Activities'} · Workout</title></svelte:head>

<header class="pt-safe">
	<div class="flex h-12 items-center justify-end gap-1 pt-2">
		<a href="/friends" class="relative rounded-full p-1.5 text-label hover:bg-fill" aria-label="Friends">
			<Icon name="people" size={24} />
			{#if pendingRequests}<span class="absolute top-1 right-0.5 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-[var(--bg)]"></span>{/if}
		</a>
		<a href="/settings" class="rounded-full p-1.5 text-label hover:bg-fill" aria-label="Settings"><Icon name="gear" size={24} /></a>
	</div>
	<div class="flex items-center gap-3">
		<Avatar name={user.name} picture={user.picture} size={56} />
		<div class="min-w-0">
			<h1 class="t-title truncate">{user.name}</h1>
			<a href="/settings" class="t-foot text-accent">Edit profile</a>
		</div>
	</div>
	<nav class="mt-4 flex border-b border-separator" aria-label="You">
		{#each tabs as t (t.key)}
			<a
				href={t.href}
				aria-current={active === t.key ? 'page' : undefined}
				class="t-sub relative flex-1 pb-2.5 text-center font-semibold {active === t.key ? 'text-label' : 'text-label-2'}"
			>
				{t.label}
				{#if active === t.key}<span class="absolute inset-x-6 -bottom-px h-[3px] rounded-full bg-accent"></span>{/if}
			</a>
		{/each}
	</nav>
</header>
