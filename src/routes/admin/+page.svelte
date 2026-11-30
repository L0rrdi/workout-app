<script lang="ts">
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
</script>

<div class="min-h-screen bg-neutral-950 text-white">
	<div class="mx-auto max-w-2xl px-4 py-10">
		<div class="mb-8 flex items-center gap-3">
			<h1 class="text-2xl font-semibold tracking-tight text-white">Console</h1>
			<span
				class="rounded-full border border-red-500/30 bg-red-500/20 px-2 py-0.5 text-xs font-medium text-red-400"
				>Admin</span
			>
		</div>

		<!-- Stats -->
		<div class="mb-8 grid grid-cols-3 gap-3">
			<div class="flex flex-col gap-1 rounded-lg border border-white/10 bg-white/5 p-4">
				<span class="text-xs font-medium tracking-wide text-white/40 uppercase">Users</span>
				<span class="text-3xl font-semibold text-white">{data.stats.users}</span>
			</div>
			<div class="flex flex-col gap-1 rounded-lg border border-white/10 bg-white/5 p-4">
				<span class="text-xs font-medium tracking-wide text-white/40 uppercase">Workouts</span>
				<span class="text-3xl font-semibold text-white">{data.stats.workouts}</span>
			</div>
			<div class="flex flex-col gap-1 rounded-lg border border-white/10 bg-white/5 p-4">
				<span class="text-xs font-medium tracking-wide text-white/40 uppercase">Exercises</span>
				<span class="text-3xl font-semibold text-white">{data.stats.exercises}</span>
			</div>
		</div>

		<!-- Top exercises -->
		<div class="mb-8">
			<p class="mb-3 text-xs font-medium tracking-wide text-white/40 uppercase">Top exercises</p>
			{#if data.topExercises.length === 0}
				<div
					class="rounded-lg border border-white/10 bg-white/5 px-4 py-8 text-center text-sm text-white/30"
				>
					No exercises yet
				</div>
			{:else}
				{@const max = data.topExercises[0].count}
				<div class="divide-y divide-white/5 rounded-lg border border-white/10 bg-white/5">
					{#each data.topExercises as ex, i (ex.name)}
						<div class="flex items-center gap-3 px-4 py-3">
							<span class="w-4 shrink-0 text-right text-xs font-medium text-white/30 tabular-nums"
								>{i + 1}</span
							>
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm text-white capitalize">{ex.name}</p>
								<div class="mt-1 h-1 overflow-hidden rounded-full bg-white/10">
									<div
										class="h-full rounded-full bg-white/40"
										style="width: {Math.round((ex.count / max) * 100)}%"
									></div>
								</div>
							</div>
							<span class="shrink-0 text-sm text-white/70 tabular-nums">{ex.count}</span>
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<!-- Users table -->
		<div>
			<p class="mb-3 text-xs font-medium tracking-wide text-white/40 uppercase">All users</p>
			<div class="overflow-hidden rounded-lg border border-white/10 bg-white/5">
				<!-- Header -->
				<div
					class="grid grid-cols-[auto_1fr_auto] items-center gap-4 border-b border-white/10 px-4 py-2 sm:grid-cols-[auto_1fr_auto_auto]"
				>
					<div class="w-7"></div>
					<span class="text-xs font-medium tracking-wide text-white/40 uppercase">User</span>
					<span class="text-right text-xs font-medium tracking-wide text-white/40 uppercase"
						>Workouts</span
					>
					<span
						class="hidden text-right text-xs font-medium tracking-wide text-white/40 uppercase sm:block"
						>Joined</span
					>
				</div>
				<!-- Rows -->
				<div class="divide-y divide-white/5">
					{#each data.users as u (u.id)}
						<a
							href="/admin/users/{u.id}"
							class="grid grid-cols-[auto_1fr_auto] items-center gap-4 px-4 py-3 hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:outline-none active:bg-white/10 sm:grid-cols-[auto_1fr_auto_auto]"
						>
							{#if u.picture}
								<img
									src={u.picture}
									alt={u.name}
									referrerpolicy="no-referrer"
									class="h-7 w-7 shrink-0 rounded-full ring-1 ring-white/10"
								/>
							{:else}
								<div
									class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-medium text-white/60"
								>
									{u.name[0]}
								</div>
							{/if}
							<div class="min-w-0">
								<p class="truncate text-sm text-white">{u.name}</p>
								<p class="truncate text-xs text-white/40">{u.email}</p>
							</div>
							<span class="text-right text-sm text-white/70 tabular-nums">{u.workout_count}</span>
							<span class="hidden text-right text-xs text-white/30 sm:block"
								>{new Date(u.created_at).toLocaleDateString()}</span
							>
						</a>
					{:else}
						<div class="px-4 py-8 text-center text-sm text-white/30">No users yet</div>
					{/each}
				</div>
			</div>
		</div>

		<!-- Activity feed -->
		<div class="mt-8">
			<p class="mb-3 text-xs font-medium tracking-wide text-white/40 uppercase">Recent activity</p>
			<div class="divide-y divide-white/5 rounded-lg border border-white/10 bg-white/5">
				{#each data.recentActivity as w (w.id)}
					<a
						href="/workouts/{w.id}"
						class="flex items-center gap-3 px-4 py-3 hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:outline-none active:bg-white/10"
					>
						{#if w.user_picture}
							<img
								src={w.user_picture}
								alt={w.user_name}
								referrerpolicy="no-referrer"
								class="h-7 w-7 shrink-0 rounded-full ring-1 ring-white/10"
							/>
						{:else}
							<div
								class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-medium text-white/60"
							>
								{w.user_name[0]}
							</div>
						{/if}
						<div class="min-w-0 flex-1">
							<p class="truncate text-sm text-white">{w.title}</p>
							<p class="text-xs text-white/40">
								{w.user_name} &middot; {w.exercise_count} exercise{w.exercise_count === 1
									? ''
									: 's'}
							</p>
						</div>
						<span class="shrink-0 text-xs text-white/30">{w.date}</span>
					</a>
				{:else}
					<div class="px-4 py-8 text-center text-sm text-white/30">No workouts yet</div>
				{/each}
			</div>
		</div>
	</div>
</div>
