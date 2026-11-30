<!-- src/routes/workouts/[id]/save-template/+page.svelte -->
<script lang="ts">
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let newTitle = $state(data.workout.title);
	let saving = $state(false);
	let errorMsg = $state('');
	let confirmId = $state<string | null>(null);

	async function saveAsNew() {
		saving = true;
		errorMsg = '';
		try {
			const res = await fetch('/api/templates', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					title: newTitle.trim() || 'Template',
					tag: data.workout.tag,
					exercises: data.exercises
				})
			});
			if (!res.ok) throw new Error();
			window.location.href = `/workouts/${data.workout.id}`;
		} catch {
			errorMsg = 'Could not save template.';
			saving = false;
		}
	}

	async function overwrite(templateId: string, title: string) {
		saving = true;
		errorMsg = '';
		try {
			const res = await fetch(`/api/templates?id=${templateId}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ title, tag: data.workout.tag, exercises: data.exercises })
			});
			if (!res.ok) throw new Error();
			window.location.href = `/workouts/${data.workout.id}`;
		} catch {
			errorMsg = 'Could not overwrite template.';
			saving = false;
			confirmId = null;
		}
	}
</script>

<svelte:head><title>Save as template</title></svelte:head>

<div class="min-h-screen bg-neutral-950 text-white">
	<div class="mx-auto max-w-2xl space-y-6 px-6 py-10">
		<a
			href="/workouts/{data.workout.id}"
			class="inline-flex items-center gap-1 rounded text-sm text-white/40 hover:text-white focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none active:text-white/60"
		>
			← Back
		</a>

		<div class="space-y-1">
			<h1 class="text-2xl font-semibold tracking-tight">Save as template</h1>
			<p class="text-sm text-white/50">
				{data.exercises.length} exercise{data.exercises.length !== 1 ? 's' : ''} from "{data.workout
					.title}"
			</p>
		</div>

		<!-- Save as new -->
		<div class="space-y-3 rounded-md border border-white/10 bg-white/5 p-4">
			<p class="text-xs font-medium tracking-wide text-white/40 uppercase">Save as new template</p>
			<input
				type="text"
				bind:value={newTitle}
				placeholder="Template name"
				class="w-full rounded border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:ring-2 focus:ring-white/20 focus:outline-none"
			/>
			<button
				onclick={saveAsNew}
				disabled={saving}
				class="w-full rounded bg-white px-4 py-2 text-sm font-medium text-neutral-950 hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:outline-none active:bg-white/75 disabled:cursor-not-allowed disabled:opacity-40"
			>
				{saving ? 'Saving…' : 'Save as new template'}
			</button>
		</div>

		{#if data.templates.length > 0}
			<!-- Overwrite existing -->
			<div class="space-y-2">
				<p class="px-1 text-xs font-medium tracking-wide text-white/40 uppercase">
					Or overwrite an existing template
				</p>
				<div class="divide-y divide-white/5 rounded-md border border-white/10 bg-white/5">
					{#each data.templates as t (t.id)}
						<div class="flex items-center justify-between px-4 py-3">
							<div class="flex items-center gap-2">
								<p class="text-sm font-medium text-white">{t.title}</p>
								{#if t.tag}
									<span
										class="rounded border border-white/10 bg-white/10 px-1.5 py-0.5 text-xs font-medium text-white/60"
										>{t.tag}</span
									>
								{/if}
							</div>
							{#if confirmId === t.id}
								<div class="flex gap-2">
									<button
										onclick={() => overwrite(t.id, t.title)}
										disabled={saving}
										class="rounded border border-red-500/25 bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/25 focus-visible:ring-2 focus-visible:ring-red-500/30 focus-visible:outline-none active:bg-red-500/10 disabled:opacity-40"
										>Confirm overwrite</button
									>
									<button
										onclick={() => (confirmId = null)}
										disabled={saving}
										class="rounded px-3 py-1.5 text-xs text-white/40 hover:text-white focus-visible:outline-none active:text-white/60"
										>Cancel</button
									>
								</div>
							{:else}
								<button
									onclick={() => (confirmId = t.id)}
									disabled={saving}
									class="rounded border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/60 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none active:bg-white/5 disabled:opacity-40"
									>Overwrite</button
								>
							{/if}
						</div>
					{/each}
				</div>
			</div>
		{/if}

		{#if errorMsg}
			<p class="text-sm text-red-400">{errorMsg}</p>
		{/if}
	</div>
</div>
