<!-- src/routes/profile/+page.svelte -->
<script lang="ts">
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let user = $derived(data.user);
	let isAdmin = $derived(data.isAdmin);

	const fmtDate = (d: string) =>
		new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
</script>

<div class="min-h-screen bg-neutral-950 text-white">
	<div class="mx-auto max-w-2xl space-y-6 px-6 py-10">
		<h1 class="text-2xl font-semibold tracking-tight">Profile</h1>

		{#if user}
			<div class="space-y-6 rounded-md border border-white/10 bg-white/5 p-6">
				<!-- Avatar + name -->
				<div class="flex items-center gap-4">
					{#if user.picture}
						<img
							src={user.picture}
							alt={user.name}
							referrerpolicy="no-referrer"
							class="h-16 w-16 rounded-full ring-1 ring-white/10"
						/>
					{:else}
						<div
							class="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 text-xl font-semibold text-white/60"
						>
							{user.name[0]}
						</div>
					{/if}

					<div>
						<div class="flex items-center gap-2">
							<span class="text-lg font-semibold">{user.name}</span>
							{#if isAdmin}
								<span
									class="rounded border border-red-500/30 bg-red-500/20 px-1.5 py-0.5 text-xs font-semibold text-red-400"
								>
									Admin
								</span>
							{/if}
						</div>
						<p class="mt-0.5 text-sm text-white/50">{user.email}</p>
					</div>
				</div>

				<!-- Details -->
				<div class="divide-y divide-white/5">
					<div class="flex items-center justify-between py-3">
						<span class="text-xs font-medium tracking-wide text-white/40 uppercase"
							>Date joined</span
						>
						<span class="text-sm text-white/70">{fmtDate(user.created_at)}</span>
					</div>
					<div class="flex items-center justify-between py-3">
						<span class="text-xs font-medium tracking-wide text-white/40 uppercase">Account</span>
						<span class="text-sm text-white/70">Google</span>
					</div>
				</div>

				<!-- Sign out -->
				<a
					href="/auth/logout"
					class="inline-flex rounded-md border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/70 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:outline-none active:bg-white/5"
				>
					Sign out
				</a>
			</div>
		{/if}
	</div>
</div>
