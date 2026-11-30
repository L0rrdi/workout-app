<script lang="ts">
	import { goto } from '$app/navigation';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import NumberField from '#lib/ui/NumberField.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import ExercisePicker from '#lib/ui/ExercisePicker.svelte';
	import { api } from '#lib/client/api.ts';
	import { attempt, toast } from '#lib/client/toast.svelte.ts';
	import { key } from '#lib/client/editor.ts';

	let { data } = $props();

	type Ex = { key: string; exercise_id: string | null; name: string; target_sets: number | null; target_reps: number | null; notes: string };
	// svelte-ignore state_referenced_locally
	const t = data.template;
	let title = $state(t?.title ?? '');
	let tag = $state(t?.tag ?? '');
	let notes = $state(t?.notes ?? '');
	let exercises = $state<Ex[]>(
		(t?.exercises ?? []).map((e) => ({ key: key(), exercise_id: e.exercise_id, name: e.name, target_sets: e.target_sets, target_reps: e.target_reps, notes: e.notes ?? '' }))
	);
	let pickerOpen = $state(false);
	let deleteOpen = $state(false);
	let saving = $state(false);

	function move(i: number, d: -1 | 1) {
		const j = i + d;
		if (j < 0 || j >= exercises.length) return;
		[exercises[i], exercises[j]] = [exercises[j], exercises[i]];
	}

	async function save() {
		saving = true;
		const body = {
			title: title.trim() || 'Routine',
			tag: tag.trim() || null,
			notes: notes.trim() || null,
			exercises: exercises.map((e) => ({
				...(e.exercise_id ? { exercise_id: e.exercise_id } : { name: e.name }),
				target_sets: e.target_sets ?? 3,
				target_reps: e.target_reps,
				notes: e.notes.trim() || null
			}))
		};
		const r = await attempt(() => (t ? api<{ id: string }>('PUT', `/api/templates/${t.id}`, body) : api<{ id: string }>('POST', '/api/templates', body)));
		saving = false;
		if (r) {
			toast('Routine saved', 'success');
			await goto('/templates', { replace: true });
		}
	}

	async function remove() {
		if (!t) return;
		const r = await attempt(() => api('DELETE', `/api/templates/${t.id}`));
		if (r !== undefined) await goto('/templates', { replace: true });
	}
</script>

<PageHeader title={t ? 'Edit routine' : 'New routine'} large={false} back="/templates" backLabel="Routines">
	{#snippet actions()}<button type="button" class="btn btn-plain btn-sm font-semibold" disabled={saving} onclick={save}>Save</button>{/snippet}
</PageHeader>

<input class="t-title mt-3 w-full bg-transparent py-1 outline-none placeholder:text-label-3" placeholder="Routine name" bind:value={title} maxlength="200" aria-label="Routine name" />
<div class="group mt-3">
	<label class="flex min-h-11 items-center justify-between gap-3 px-4"><span>Tag</span><input class="cell-input text-label-2" placeholder="Optional" bind:value={tag} maxlength="50" /></label>
	<textarea class="w-full resize-none bg-transparent px-4 py-3 outline-none placeholder:text-label-3" rows="2" placeholder="Notes" bind:value={notes} maxlength="2000"></textarea>
</div>

<div class="mt-5 space-y-2">
	{#each exercises as e, i (e.key)}
		<div class="card flex items-center gap-2 py-2 pr-2 pl-4">
			<div class="min-w-0 flex-1">
				<div class="truncate font-medium">{e.name}</div>
				<div class="t-foot mt-1 flex items-center gap-1.5 text-label-2">
					<NumberField bind:value={e.target_sets} integer min={1} max={20} class="w-10 rounded-md bg-fill py-0.5 text-center outline-none" label="Sets" />
					sets ×
					<NumberField bind:value={e.target_reps} integer min={1} max={100} class="w-10 rounded-md bg-fill py-0.5 text-center outline-none" placeholder="–" label="Reps" />
					reps
				</div>
			</div>
			<button type="button" class="rounded-full p-1.5 text-label-2 hover:bg-fill disabled:opacity-30" disabled={i === 0} aria-label="Move up" onclick={() => move(i, -1)}><Icon name="chevronLeft" size={18} class="rotate-90" /></button>
			<button type="button" class="rounded-full p-1.5 text-label-2 hover:bg-fill disabled:opacity-30" disabled={i === exercises.length - 1} aria-label="Move down" onclick={() => move(i, 1)}><Icon name="chevronRight" size={18} class="rotate-90" /></button>
			<button type="button" class="rounded-full p-1.5 text-label-2 hover:bg-fill hover:text-danger" aria-label="Remove" onclick={() => exercises.splice(i, 1)}><Icon name="x" size={18} /></button>
		</div>
	{/each}
	<button type="button" class="btn btn-tinted btn-block" onclick={() => (pickerOpen = true)}><Icon name="plus" size={20} stroke={2.6} /> Add exercises</button>
</div>

{#if t}
	<button type="button" class="btn btn-danger btn-block mt-8" onclick={() => (deleteOpen = true)}>Delete routine</button>
{/if}

<ExercisePicker
	bind:open={pickerOpen}
	catalog={data.catalog}
	onpick={(items) => {
		for (const it of items) exercises.push({ key: key(), exercise_id: it.id, name: it.name, target_sets: 3, target_reps: null, notes: '' });
	}}
/>

<Sheet bind:open={deleteOpen} title="Delete routine?">
	<p class="t-sub px-1 text-label-2">Workouts you logged from it are kept.</p>
	<button type="button" class="btn btn-danger btn-block mt-5" onclick={remove}>Delete</button>
</Sheet>
