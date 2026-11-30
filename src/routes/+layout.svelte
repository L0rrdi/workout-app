<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import type { LayoutData } from './$types';

	let { children, data }: { children: any; data: LayoutData } = $props();

	let path = $derived(page.url.pathname);
	let user = $derived(data.user);
	let isAdmin = $derived(user?.email === 'nosviland@gmail.com');
	let showNav = $derived(!path.startsWith('/login'));

	let menuOpen = $state(false);

	$effect(() => {
		path;
		menuOpen = false;
	});
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>

{#if showNav}
	<nav class="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-neutral-950">
		<div class="flex h-14 items-center px-6">
			<a
				href="/"
				class="mr-auto rounded text-sm font-semibold tracking-tight text-white hover:text-white/80 focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none active:text-white/60"
			>
				Workout App
			</a>

			<!-- Desktop nav -->
			<div class="hidden items-center gap-6 md:flex">
				<a
					href="/feed"
					class="rounded text-sm focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none active:text-white/50
					{path.startsWith('/feed') ? 'font-medium text-white' : 'text-white/50 hover:text-white'}"
				>
					Feed
				</a>
				<a
					href="/workouts"
					class="rounded text-sm focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none active:text-white/50
					{path.startsWith('/workouts') ? 'font-medium text-white' : 'text-white/50 hover:text-white'}"
				>
					Workouts
				</a>
				<a
					href="/progress"
					class="rounded text-sm focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none active:text-white/50
					{path.startsWith('/progress') ? 'font-medium text-white' : 'text-white/50 hover:text-white'}"
				>
					Progress
				</a>
				<a
					href="/you"
					class="rounded text-sm focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none active:text-white/50
					{path.startsWith('/you') ? 'font-medium text-white' : 'text-white/50 hover:text-white'}"
				>
					You
				</a>
				<a
					href="/workouts/new"
					class="rounded px-3 py-1.5 text-sm font-medium focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:outline-none
					{path === '/workouts/new'
						? 'bg-white text-neutral-950'
						: 'bg-white/10 text-white hover:bg-white hover:text-neutral-950 active:bg-white/75'}"
				>
					+ New
				</a>
				{#if user}
					<div class="group relative border-l border-white/10 pl-2">
						<button
							class="flex items-center rounded focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none"
						>
							{#if user.picture}
								<img
									src={user.picture}
									alt={user.name}
									referrerpolicy="no-referrer"
									class="h-7 w-7 rounded-full ring-1 ring-white/10 group-hover:ring-white/30"
								/>
							{:else}
								<div
									class="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-xs font-medium text-white/60 group-hover:bg-white/20"
								>
									{user.name[0]}
								</div>
							{/if}
						</button>
						<div
							class="pointer-events-none absolute top-full right-0 z-50 -translate-y-1 pt-2 opacity-0 transition duration-150 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100"
						>
							<div class="w-36 rounded-md border border-white/10 bg-neutral-900 py-1 shadow-xl">
								<a
									href="/profile"
									class="block px-3 py-2 text-sm text-white/70 hover:bg-white/5 hover:text-white active:bg-white/10"
									>Profile</a
								>
								<a
									href="/friends"
									class="block px-3 py-2 text-sm text-white/70 hover:bg-white/5 hover:text-white active:bg-white/10"
									>Friends</a
								>
								<a
									href="/records"
									class="block px-3 py-2 text-sm text-white/70 hover:bg-white/5 hover:text-white active:bg-white/10"
									>Records</a
								>
								<a
									href="/import"
									class="block px-3 py-2 text-sm text-white/70 hover:bg-white/5 hover:text-white active:bg-white/10"
									>Import</a
								>
								<a
									href="/settings"
									class="block px-3 py-2 text-sm text-white/70 hover:bg-white/5 hover:text-white active:bg-white/10"
									>Settings</a
								>
								{#if isAdmin}
									<div class="my-1 border-t border-white/10"></div>
									<a
										href="/admin"
										class="block px-3 py-2 text-sm text-red-400 hover:bg-white/5 hover:text-red-300 active:bg-white/10"
										>Console</a
									>
								{/if}
								<div class="my-1 border-t border-white/10"></div>
								<a
									href="/auth/logout"
									data-sveltekit-reload
									class="block px-3 py-2 text-sm text-white/70 hover:bg-white/5 hover:text-white active:bg-white/10"
									>Log out</a
								>
							</div>
						</div>
					</div>
				{/if}
			</div>

			<!-- Mobile hamburger -->
			<button
				onclick={() => (menuOpen = !menuOpen)}
				class="flex h-8 w-8 flex-col items-center justify-center gap-1.5 rounded focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none md:hidden"
				aria-label="Toggle menu"
			>
				<span
					class="block h-px w-5 bg-white transition-transform duration-200 {menuOpen
						? 'translate-y-1.75 rotate-45'
						: ''}"
				></span>
				<span
					class="block h-px w-5 bg-white transition-opacity duration-200 {menuOpen
						? 'opacity-0'
						: ''}"
				></span>
				<span
					class="block h-px w-5 bg-white transition-transform duration-200 {menuOpen
						? '-translate-y-1.75 -rotate-45'
						: ''}"
				></span>
			</button>
		</div>

		<!-- Mobile dropdown -->
		{#if menuOpen}
			<div
				class="mobile-menu flex flex-col gap-1 border-t border-white/10 bg-neutral-950 px-4 py-3 md:hidden"
			>
				<a
					href="/feed"
					class="flex items-center rounded-md px-3 py-2.5 text-sm {path.startsWith('/feed')
						? 'bg-white/5 font-medium text-white'
						: 'text-white/60 hover:bg-white/5 hover:text-white'} active:bg-white/10"
				>
					Feed
				</a>
				<a
					href="/workouts"
					class="flex items-center rounded-md px-3 py-2.5 text-sm {path.startsWith('/workouts')
						? 'bg-white/5 font-medium text-white'
						: 'text-white/60 hover:bg-white/5 hover:text-white'} active:bg-white/10"
				>
					Workouts
				</a>
				<a
					href="/progress"
					class="flex items-center rounded-md px-3 py-2.5 text-sm {path.startsWith('/progress')
						? 'bg-white/5 font-medium text-white'
						: 'text-white/60 hover:bg-white/5 hover:text-white'} active:bg-white/10"
				>
					Progress
				</a>
				<a
					href="/you"
					class="flex items-center rounded-md px-3 py-2.5 text-sm {path.startsWith('/you')
						? 'bg-white/5 font-medium text-white'
						: 'text-white/60 hover:bg-white/5 hover:text-white'} active:bg-white/10"
				>
					You
				</a>
				<a
					href="/workouts/new"
					class="flex items-center rounded-md px-3 py-2.5 text-sm {path === '/workouts/new'
						? 'bg-white/5 font-medium text-white'
						: 'text-white/60 hover:bg-white/5 hover:text-white'} active:bg-white/10"
				>
					+ New
				</a>
				{#if user}
					<div class="my-1 border-t border-white/10"></div>
					<a
						href="/profile"
						class="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-white/60 hover:bg-white/5 hover:text-white active:bg-white/10"
					>
						{#if user.picture}
							<img
								src={user.picture}
								alt={user.name}
								referrerpolicy="no-referrer"
								class="h-6 w-6 shrink-0 rounded-full ring-1 ring-white/10"
							/>
						{:else}
							<div
								class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-medium text-white/60"
							>
								{user.name[0]}
							</div>
						{/if}
						Profile
					</a>
					<a
						href="/friends"
						class="flex items-center rounded-md px-3 py-2.5 text-sm text-white/60 hover:bg-white/5 hover:text-white active:bg-white/10"
						>Friends</a
					>
					<a
						href="/records"
						class="flex items-center rounded-md px-3 py-2.5 text-sm text-white/60 hover:bg-white/5 hover:text-white active:bg-white/10"
						>Records</a
					>
					<a
						href="/import"
						class="flex items-center rounded-md px-3 py-2.5 text-sm text-white/60 hover:bg-white/5 hover:text-white active:bg-white/10"
						>Import</a
					>
					<a
						href="/settings"
						class="flex items-center rounded-md px-3 py-2.5 text-sm text-white/60 hover:bg-white/5 hover:text-white active:bg-white/10"
						>Settings</a
					>
					{#if isAdmin}
						<a
							href="/admin"
							class="flex items-center rounded-md px-3 py-2.5 text-sm text-red-400 hover:bg-white/5 hover:text-red-300 active:bg-white/10"
							>Console</a
						>
					{/if}
					<div class="my-1 border-t border-white/10"></div>
					<a
						href="/auth/logout"
						data-sveltekit-reload
						class="flex items-center rounded-md px-3 py-2.5 text-sm text-white/60 hover:bg-white/5 hover:text-white active:bg-white/10"
						>Log out</a
					>
				{/if}
			</div>
		{/if}
	</nav>
{/if}

<div class="{showNav ? 'pt-14' : ''} page-fade">
	{@render children()}
</div>
