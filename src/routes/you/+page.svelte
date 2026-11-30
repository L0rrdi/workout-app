<!-- src/routes/you/+page.svelte -->
<script lang="ts">
	import { onMount } from 'svelte';
	import { fetchWorkouts } from '#lib/storage.ts';
	import type { Workout } from '#lib/storage.ts';
	import Heatmap from '#lib/components/Heatmap.svelte';
	import { page } from '$app/state';

	let user = $derived(page.data.user);

	let workouts = $state<Workout[]>([]);
	let loading = $state(true);
	let error = $state('');
	let heatmapMonths = $state(6);

	const RANGES = [
		{ label: '3M', months: 3 },
		{ label: '6M', months: 6 },
		{ label: '12M', months: 12 }
	];

	onMount(async () => {
		try {
			workouts = await fetchWorkouts();
		} catch {
			error = 'Could not load workouts.';
		} finally {
			loading = false;
		}
	});

	const fmt = (d: string) =>
		new Date(d + 'T00:00:00').toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric'
		});

	// Monday 00:00 of the current week, as a YYYY-MM-DD comparable string
	function mondayKey(): string {
		const now = new Date();
		const monday = new Date(
			now.getFullYear(),
			now.getMonth(),
			now.getDate() - ((now.getDay() + 6) % 7)
		);
		return `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
	}

	const thisWeek = $derived(() => workouts.filter((w) => w.date >= mondayKey()).length);

	const thisMonth = $derived(() => {
		const now = new Date();
		const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
		return workouts.filter((w) => w.date.startsWith(prefix)).length;
	});

	const totalMinutes = $derived(() =>
		workouts.reduce((sum, w) => sum + (w.duration_minutes ?? 0), 0)
	);

	function fmtMinutes(min: number): string {
		if (min === 0) return '—';
		const h = Math.floor(min / 60);
		const m = min % 60;
		if (h === 0) return `${m}m`;
		return m === 0 ? `${h}h` : `${h}h ${m}m`;
	}

	const heatmapDates = $derived(() => workouts.map((w) => w.date));
	const recent = $derived(() => workouts.slice(0, 5));
</script>

<svelte:head><title>You</title></svelte:head>

<div class="min-h-screen bg-neutral-950 text-white">
	<div class="mx-auto max-w-2xl space-y-6 px-6 py-10">
		<!-- Header -->
		{#if user}
			<div class="flex items-center gap-4">
				{#if user.picture}
					<img
						src={user.picture}
						alt={user.name}
						referrerpolicy="no-referrer"
						class="h-14 w-14 rounded-full ring-1 ring-white/10"
					/>
				{:else}
					<div
						class="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-xl font-semibold text-white/60"
					>
						{user.name[0]}
					</div>
				{/if}
				<div>
					<h1 class="text-2xl font-semibold tracking-tight">{user.name}</h1>
					<p class="text-sm text-white/40">
						Member since {new Date(user.created_at).toLocaleDateString('en-US', {
							month: 'long',
							year: 'numeric'
						})}
					</p>
				</div>
			</div>
		{/if}

		{#if loading}
			<div class="grid animate-pulse grid-cols-2 gap-3 sm:grid-cols-4">
				{#each [1, 2, 3, 4] as i (i)}
					<div class="h-20 rounded-md border border-white/10 bg-white/5"></div>
				{/each}
			</div>
		{:else if error}
			<p class="text-sm text-red-400">{error}</p>
		{:else}
			<!-- Stats -->
			<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<div class="rounded-md border border-white/10 bg-white/5 p-4">
					<p class="text-2xl font-semibold tabular-nums">{workouts.length}</p>
					<p class="mt-0.5 text-xs text-white/40">Total workouts</p>
				</div>
				<div class="rounded-md border border-white/10 bg-white/5 p-4">
					<p class="text-2xl font-semibold tabular-nums">{thisWeek()}</p>
					<p class="mt-0.5 text-xs text-white/40">This week</p>
				</div>
				<div class="rounded-md border border-white/10 bg-white/5 p-4">
					<p class="text-2xl font-semibold tabular-nums">{thisMonth()}</p>
					<p class="mt-0.5 text-xs text-white/40">This month</p>
				</div>
				<div class="rounded-md border border-white/10 bg-white/5 p-4">
					<p class="text-2xl font-semibold tabular-nums">{fmtMinutes(totalMinutes())}</p>
					<p class="mt-0.5 text-xs text-white/40">Time trained</p>
				</div>
			</div>

			<!-- Heatmap -->
			<div class="space-y-3 rounded-md border border-white/10 bg-white/5 p-4">
				<div class="flex items-center justify-between">
					<p class="text-xs font-medium tracking-wide text-white/40 uppercase">Activity</p>
					<div class="flex gap-1">
						{#each RANGES as r (r.months)}
							<button
								onclick={() => (heatmapMonths = r.months)}
								class="rounded px-2 py-1 text-xs font-medium focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none
                  {heatmapMonths === r.months
									? 'bg-white text-neutral-950'
									: 'border border-white/10 bg-white/5 text-white/50 hover:bg-white/10 hover:text-white active:bg-white/5'}"
								>{r.label}</button
							>
						{/each}
					</div>
				</div>
				<Heatmap dates={heatmapDates()} months={heatmapMonths} />
			</div>

			<!-- Recent workouts -->
			<div class="rounded-md border border-white/10 bg-white/5">
				<div class="flex items-center justify-between border-b border-white/10 px-4 py-3">
					<p class="text-xs font-medium tracking-wide text-white/40 uppercase">Recent workouts</p>
					<a
						href="/workouts"
						class="rounded text-xs text-white/40 hover:text-white focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none active:text-white/60"
						>View all</a
					>
				</div>
				{#if recent().length === 0}
					<p class="px-4 py-6 text-center text-sm text-white/40">No workouts yet.</p>
				{:else}
					<ul class="divide-y divide-white/5">
						{#each recent() as w (w.id)}
							<li>
								<a
									href="/workouts/{w.id}"
									class="flex items-center justify-between px-4 py-3 hover:bg-white/5 focus-visible:bg-white/5 focus-visible:outline-none active:bg-white/10"
								>
									<div>
										<p class="text-sm font-medium text-white">{w.title}</p>
										<p class="mt-0.5 text-xs text-white/40">
											{fmt(w.date)} · {w.exercises.length} exercise{w.exercises.length !== 1
												? 's'
												: ''}{w.duration_minutes ? ` · ${w.duration_minutes} min` : ''}
										</p>
									</div>
									{#if w.tag}
										<span
											class="rounded border border-white/10 bg-white/10 px-1.5 py-0.5 text-xs font-medium text-white/60"
											>{w.tag}</span
										>
									{/if}
								</a>
							</li>
						{/each}
					</ul>
				{/if}
			</div>

			<!-- Links -->
			<div class="grid grid-cols-2 gap-3">
				<a
					href="/progress"
					class="rounded-md border border-white/10 bg-white/5 px-4 py-3 text-center text-sm text-white/70 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:outline-none active:bg-white/5"
					>Progress →</a
				>
				<a
					href="/records"
					class="rounded-md border border-white/10 bg-white/5 px-4 py-3 text-center text-sm text-white/70 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:outline-none active:bg-white/5"
					>Records →</a
				>
			</div>
		{/if}
	</div>
</div>
