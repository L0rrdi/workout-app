<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import Icon, { type IconName } from '#lib/ui/Icon.svelte';
	import Avatar from '#lib/ui/Avatar.svelte';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { store } from '#lib/client/api.ts';

	let { children, data } = $props();

	const path = $derived(page.url.pathname);
	const user = $derived(data.user);
	const bare = $derived(path.startsWith('/login') || path.startsWith('/oauth') || !user);

	type Tab = { href: string; label: string; icon: IconName; match: (p: string) => boolean };
	// Strava-style main menu: Home · Friends · Record · Train · You
	const tabs: Tab[] = [
		{ href: '/', label: 'Home', icon: 'home', match: (p) => p === '/' || p.startsWith('/notifications') },
		{ href: '/friends', label: 'Friends', icon: 'people', match: (p) => p.startsWith('/friends') || p.startsWith('/u/') },
		{ href: '/workouts/new', label: 'Record', icon: 'plus', match: (p) => p === '/workouts/new' },
		{ href: '/templates', label: 'Train', icon: 'dumbbell', match: (p) => p.startsWith('/templates') || p.startsWith('/exercises') },
		{
			href: '/you',
			label: 'You',
			icon: 'person',
			match: (p) => ['/you', '/progress', '/settings', '/import', '/admin'].some((x) => p.startsWith(x)) || (p.startsWith('/workouts') && p !== '/workouts/new')
		}
	];
	const more: Tab[] = [
		{ href: '/notifications', label: 'Notifications', icon: 'bell', match: (p) => p.startsWith('/notifications') },
		{ href: '/settings', label: 'Settings', icon: 'gear', match: (p) => p.startsWith('/settings') }
	];

	// Live workout indicator on the Start tab.
	let liveSince = $state<number | null>(null);
	let now = $state(Date.now());

	onMount(() => {
		// Tell the server our timezone so "today" is right.
		const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
		if (tz) document.cookie = `tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax; secure`;
		const t = setInterval(() => {
			now = Date.now();
			liveSince = store.get<{ started_at: number | null }>('draft:new')?.started_at ?? null;
		}, 1000);
		liveSince = store.get<{ started_at: number | null }>('draft:new')?.started_at ?? null;
		return () => clearInterval(t);
	});

	const liveLabel = $derived.by(() => {
		if (!liveSince) return null;
		const m = Math.floor((now - liveSince) / 60000);
		return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
	});
</script>

{#if bare}
	{@render children()}
{:else}
	<div class="md:flex">
		<!-- Desktop sidebar -->
		<aside class="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-separator px-3 py-5 md:flex">
			<a href="/" class="mb-6 flex items-center gap-2 px-3">
				<span class="flex h-8 w-8 items-center justify-center rounded-[9px] bg-accent text-white"><Icon name="dumbbell" size={20} stroke={2.4} /></span>
				<span class="t-headline">Workout</span>
			</a>
			<nav class="flex flex-col gap-0.5">
				{#each tabs as t (t.href)}
					{@const active = t.match(path)}
					<a
						href={t.href}
						class="flex items-center gap-3 rounded-[10px] px-3 py-2 t-sub font-medium {active ? 'bg-fill text-label' : 'text-label-2 hover:bg-fill/60'}"
						aria-current={active ? 'page' : undefined}
					>
						<Icon name={t.icon} size={20} class={active ? 'text-accent' : ''} />
						{t.label === 'Record' ? 'Record workout' : t.label}
						{#if t.label === 'Record' && liveLabel}<span class="ml-auto rounded-full bg-accent px-2 text-[12px] font-semibold text-white tabular">{liveLabel}</span>{/if}
						{#if t.href === '/friends' && data.pendingRequests}<span class="ml-auto rounded-full bg-accent px-1.5 text-[12px] font-semibold text-white">{data.pendingRequests}</span>{/if}
					</a>
				{/each}
				<div class="my-3 h-px bg-separator"></div>
				{#each more as t (t.href)}
					{@const active = t.match(path)}
					<a href={t.href} class="flex items-center gap-3 rounded-[10px] px-3 py-2 t-sub font-medium {active ? 'bg-fill text-label' : 'text-label-2 hover:bg-fill/60'}">
						<Icon name={t.icon} size={20} class={active ? 'text-accent' : ''} />
						{t.label}
						{#if t.href === '/notifications' && data.unread}<span class="ml-auto rounded-full bg-accent px-1.5 text-[12px] font-semibold text-white">{data.unread}</span>{/if}
					</a>
				{/each}
				{#if user?.role === 'admin'}
					<a href="/admin" class="flex items-center gap-3 rounded-[10px] px-3 py-2 t-sub font-medium {path.startsWith('/admin') ? 'bg-fill text-label' : 'text-label-2 hover:bg-fill/60'}">
						<Icon name="shield" size={20} /> Admin
					</a>
				{/if}
			</nav>
			{#if user}
				<a href="/you" class="mt-auto flex items-center gap-3 rounded-[10px] px-3 py-2 hover:bg-fill/60">
					<Avatar name={user.name} picture={user.picture} size={30} />
					<span class="t-sub truncate font-medium">{user.name}</span>
				</a>
			{/if}
		</aside>

		<main class="min-w-0 flex-1">
			<div class="mx-auto max-w-2xl px-4 pb-[calc(96px+env(safe-area-inset-bottom))] md:pb-16">
				{@render children()}
			</div>
		</main>
	</div>

	<!-- Phone tab bar -->
	<nav class="blur-bar pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-separator md:hidden" aria-label="Main">
		<div class="mx-auto flex max-w-md">
			{#each tabs as t (t.href)}
				{@const active = t.match(path)}
				<a
					href={t.href}
					aria-current={active ? 'page' : undefined}
					class="relative flex flex-1 flex-col items-center gap-0.5 pt-2 pb-1.5 text-[10px] font-medium {active ? 'text-accent' : 'text-label-2'}"
				>
					{#if t.label === 'Record'}
						<!-- Raised centre record button -->
						<span
							class="-mt-5 flex h-[54px] w-[54px] items-center justify-center rounded-full bg-accent text-white shadow-[0_4px_14px_rgb(255_59_48/0.35)] ring-4 ring-[var(--bg)] {liveLabel ? 'animate-pulse' : ''}"
						>
							<Icon name={liveLabel ? 'timer' : 'plus'} size={28} stroke={2.6} />
						</span>
						<span class="tabular {active || liveLabel ? 'text-accent' : ''}">{liveLabel ?? t.label}</span>
					{:else}
						<Icon name={t.icon} size={26} stroke={active ? 2.3 : 1.8} />
						<span>{t.label}</span>
						{#if t.href === '/friends' && data.pendingRequests}<span class="absolute top-1.5 right-[calc(50%-18px)] h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-[var(--bg)]"></span>{/if}
					{/if}
				</a>
			{/each}
		</div>
	</nav>
{/if}

<!-- Toasts -->
<div class="pointer-events-none fixed inset-x-0 top-[max(12px,env(safe-area-inset-top))] z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
	{#each toasts as t (t.id)}
		<div
			class="pointer-events-auto max-w-sm rounded-full px-4 py-2.5 t-sub font-medium shadow-lg
				{t.tone === 'error' ? 'bg-danger text-white' : t.tone === 'success' ? 'inverse' : 'bg-elevated text-label'}"
			style="animation:fade-in 160ms ease-out"
		>
			{t.text}
		</div>
	{/each}
</div>
