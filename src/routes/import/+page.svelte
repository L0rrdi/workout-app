<script lang="ts">
	import { goto } from '$app/navigation';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Section from '#lib/ui/Section.svelte';
	import { api } from '#lib/client/api.ts';
	import { attempt, toast } from '#lib/client/toast.svelte.ts';
	import { NOTES_PROMPT } from '#lib/client/importPrompt.ts';

	let text = $state('');
	let busy = $state(false);

	const parsed = $derived.by(() => {
		const t = text.trim().replace(/\/\/\s*CONTINUED\s*$/i, '').trim();
		if (!t) return null;
		try {
			const v = JSON.parse(t);
			return Array.isArray(v) ? { ok: true as const, items: v as { title?: string; date?: string; exercises?: unknown[] }[] } : { ok: false as const, error: 'Expected a JSON array [ … ]' };
		} catch (e) {
			return { ok: false as const, error: e instanceof Error ? e.message : 'Invalid JSON' };
		}
	});

	async function loadFile(e: Event) {
		const f = (e.currentTarget as HTMLInputElement).files?.[0];
		if (f) text = await f.text();
	}

	async function run() {
		if (!parsed?.ok) return;
		busy = true;
		const r = await attempt(() => api<{ imported: number }>('POST', '/api/import', parsed.items));
		busy = false;
		if (r) {
			toast(`Imported ${r.imported} workouts`, 'success');
			await goto('/workouts');
		}
	}

	async function copyPrompt() {
		try {
			await navigator.clipboard.writeText(NOTES_PROMPT);
			toast('Prompt copied');
		} catch {
			toast('Copy failed', 'error');
		}
	}
</script>

<PageHeader title="Import" back="/you" backLabel="You" />

<Section title="From notes" plain footer="Paste the prompt and your notes into Claude, then paste the JSON it returns below. Or connect Claude directly in Settings and ask it to log them.">
	<div class="card p-4">
		<p class="t-sub">Turn handwritten gym notes into workouts with an AI assistant.</p>
		<button type="button" class="btn btn-tinted btn-sm mt-3" onclick={copyPrompt}>Copy prompt</button>
	</div>
</Section>

<Section title="JSON" plain>
	<div class="card p-4">
		<textarea class="field t-sub min-h-48 font-mono" placeholder={'[\n  { "title": "Push", "date": "2026-11-30", "exercises": [ { "name": "Bench Press", "sets": 3, "reps": 8, "weight": 80, "unit": "kg" } ] }\n]'} bind:value={text}></textarea>
		<label class="t-sub mt-2 inline-block cursor-pointer text-accent">
			Choose file…<input type="file" accept=".json,application/json" class="sr-only" onchange={loadFile} />
		</label>
		{#if parsed}
			{#if parsed.ok}
				<p class="t-sub mt-3">{parsed.items.length} workout{parsed.items.length === 1 ? '' : 's'} found{parsed.items.length > 500 ? ' — at most 500 per import' : ''}.</p>
				<ul class="t-foot mt-1 max-h-40 overflow-y-auto text-label-2">
					{#each parsed.items.slice(0, 50) as w, i (i)}<li>{w.date ?? '?'} · {w.title ?? 'Untitled'} · {w.exercises?.length ?? 0} exercises</li>{/each}
				</ul>
			{:else}
				<p class="t-sub mt-3 text-danger">{parsed.error}</p>
			{/if}
		{/if}
		<button type="button" class="btn btn-primary btn-block mt-4" disabled={!parsed?.ok || busy || parsed.items.length > 500} onclick={run}>{busy ? 'Importing…' : 'Import'}</button>
	</div>
</Section>
