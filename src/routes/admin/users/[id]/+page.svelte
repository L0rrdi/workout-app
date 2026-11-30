<script lang="ts">
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
	let u = $derived(data.targetUser);

	let confirming = $state(false);
	let deleting = $state(false);
	let deleteError = $state('');

	async function deleteUser() {
		deleting = true;
		deleteError = '';
		try {
			const res = await fetch(`/api/admin/users/${u.id}`, { method: 'DELETE' });
			if (!res.ok) throw new Error();
			window.location.href = '/admin';
		} catch {
			deleteError = 'Something went wrong. Try again.';
			deleting = false;
			confirming = false;
		}
	}
</script>

<div class="min-h-screen bg-neutral-950 text-white">
	<div class="mx-auto max-w-2xl px-4 py-10">
		<!-- Back -->
		<a
			href="/admin"
			class="mb-8 inline-flex items-center gap-1.5 rounded text-sm text-white/40 hover:text-white/70 focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:outline-none active:text-white/50"
		>
			<svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"
				><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" /></svg
			>
			Console
		</a>

		<!-- User profile -->
		<div class="mb-8 flex items-center gap-4 rounded-lg border border-white/10 bg-white/5 p-5">
			{#if u.picture}
				<img
					src={u.picture}
					alt={u.name}
					referrerpolicy="no-referrer"
					class="h-12 w-12 shrink-0 rounded-full ring-1 ring-white/10"
				/>
			{:else}
				<div
					class="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/10 text-lg font-medium text-white/60"
				>
					{u.name[0]}
				</div>
			{/if}
			<div class="min-w-0 flex-1">
				<p class="truncate text-base font-medium text-white">{u.name}</p>
				<p class="truncate text-sm text-white/40">{u.email}</p>
			</div>
			<div class="shrink-0 text-right">
				<p class="text-2xl font-semibold text-white tabular-nums">{data.workouts.length}</p>
				<p class="text-xs text-white/40">workout{data.workouts.length === 1 ? '' : 's'}</p>
			</div>
		</div>

		<!-- Joined + delete -->
		<div class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
			<p class="text-xs text-white/30">
				Joined {new Date(u.created_at).toLocaleDateString('en-GB', {
					day: 'numeric',
					month: 'long',
					year: 'numeric'
				})}
			</p>

			{#if confirming}
				<div class="flex flex-wrap items-center gap-2">
					<span class="text-xs text-red-400">Delete this user?</span>
					<button
						onclick={deleteUser}
						disabled={deleting}
						class="rounded-md bg-red-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-400 focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:outline-none active:bg-red-600 disabled:cursor-not-allowed disabled:opacity-40"
					>
						{deleting ? 'Deleting…' : 'Confirm'}
					</button>
					<button
						onclick={() => (confirming = false)}
						class="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/70 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:outline-none active:bg-white/5"
					>
						Cancel
					</button>
				</div>
			{:else}
				<button
					onclick={() => (confirming = true)}
					class="self-start rounded-md border border-red-500/20 bg-white/5 px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/10 focus-visible:ring-2 focus-visible:ring-red-400/40 focus-visible:outline-none active:bg-red-500/5"
				>
					Delete user
				</button>
			{/if}
		</div>

		{#if deleteError}
			<p class="mb-4 text-sm text-red-400">{deleteError}</p>
		{/if}

		<!-- Workouts list -->
		<div>
			<p class="mb-3 text-xs font-medium tracking-wide text-white/40 uppercase">Workouts</p>
			{#if data.workouts.length === 0}
				<div
					class="rounded-lg border border-white/10 bg-white/5 px-4 py-8 text-center text-sm text-white/30"
				>
					No workouts logged yet
				</div>
			{:else}
				<div class="divide-y divide-white/5 rounded-lg border border-white/10 bg-white/5">
					{#each data.workouts as w (w.id)}
						<a
							href="/workouts/{w.id}"
							class="flex items-center gap-3 px-4 py-3 hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:outline-none active:bg-white/10"
						>
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm text-white">{w.title}</p>
								<p class="text-xs text-white/40">
									{w.exercise_count} exercise{w.exercise_count === 1 ? '' : 's'}{w.notes
										? ' · has notes'
										: ''}
								</p>
							</div>
							<span class="shrink-0 text-xs text-white/30">{w.date}</span>
						</a>
					{/each}
				</div>
			{/if}
		</div>
	</div>
</div>
