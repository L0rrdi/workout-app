<!-- src/routes/settings/+page.svelte -->
<script lang="ts">
	let confirming = $state(false);
	let deleting = $state(false);
	let error = $state('');

	async function deleteAll() {
		deleting = true;
		error = '';
		try {
			const res = await fetch('/api/workouts', { method: 'DELETE' });
			if (!res.ok) throw new Error();
			window.location.href = '/workouts';
		} catch {
			error = 'Something went wrong. Try again.';
			deleting = false;
			confirming = false;
		}
	}
</script>

<svelte:head><title>Settings</title></svelte:head>

<div class="min-h-screen bg-neutral-950 text-white">
	<div class="mx-auto max-w-2xl space-y-6 px-6 py-10">
		<h1 class="text-2xl font-semibold tracking-tight">Settings</h1>

		<div class="divide-y divide-white/5 rounded-md border border-white/10 bg-white/5">
			<!-- Delete all workouts -->
			<div class="space-y-3 p-5">
				<div>
					<p class="text-sm font-medium text-white">Delete all workouts</p>
					<p class="mt-0.5 text-xs text-white/40">
						Permanently removes every workout and exercise from your account.
					</p>
				</div>

				{#if confirming}
					<div class="space-y-3 rounded-md border border-red-500/20 bg-red-500/10 p-4">
						<p class="text-sm text-red-300">Are you sure? This cannot be undone.</p>
						<div class="flex gap-2">
							<button
								onclick={deleteAll}
								disabled={deleting}
								class="rounded-md bg-red-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-400 focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:outline-none active:bg-red-600 disabled:cursor-not-allowed disabled:opacity-40"
							>
								{deleting ? 'Deleting…' : 'Yes, delete everything'}
							</button>
							<button
								onclick={() => (confirming = false)}
								class="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white/70 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:outline-none active:bg-white/5"
							>
								Cancel
							</button>
						</div>
					</div>
				{:else}
					<button
						onclick={() => (confirming = true)}
						class="rounded-md border border-red-500/20 bg-white/5 px-3 py-1.5 text-sm text-red-400 hover:bg-red-500/10 focus-visible:ring-2 focus-visible:ring-red-400/40 focus-visible:outline-none active:bg-red-500/5"
					>
						Delete all workouts
					</button>
				{/if}

				{#if error}
					<p class="text-sm text-red-400">{error}</p>
				{/if}
			</div>
		</div>
	</div>
</div>
