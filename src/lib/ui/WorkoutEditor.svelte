<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import Icon from './Icon.svelte';
	import NumberField from './NumberField.svelte';
	import Sheet from './Sheet.svelte';
	import Toggle from './Toggle.svelte';
	import ExercisePicker from './ExercisePicker.svelte';
	import { api, store } from '#lib/client/api.ts';
	import { attempt, toast } from '#lib/client/toast.svelte.ts';
	import {
		blankSet,
		defaultTitle,
		fillFromPrevious,
		key,
		keptSets,
		KIND_LABEL,
		KIND_NAME,
		setsFromLast,
		toInput,
		type EditorMode,
		type EditorState
	} from '#lib/client/editor.ts';
	import { fmtClock, fmtPace, fmtWeight, toDisplay, type Unit } from '#lib/domain/units.ts';
	import { fmtDate } from '#lib/domain/dates.ts';
	import { WORKOUT_KINDS, type HistoryEntry, type SetKind, type SetRow } from '#lib/domain/types.ts';

	type Item = { id: string; name: string; muscle_group: string | null; equipment: string | null; times?: number; last_date?: string | null };

	let {
		mode,
		initial,
		catalog,
		last,
		unit,
		tags,
		draftKey = null,
		workoutId = null,
		cancelHref,
		ondiscard
	}: {
		mode: EditorMode;
		initial: EditorState;
		catalog: Item[];
		last: Record<string, { date: string; sets: SetRow[] }>;
		unit: Unit;
		tags: string[];
		draftKey?: string | null;
		workoutId?: string | null;
		cancelHref: string;
		/** Called after a draft is discarded (instead of navigating to cancelHref). */
		ondiscard?: () => void;
	} = $props();

	// svelte-ignore state_referenced_locally
	let st = $state<EditorState>($state.snapshot(initial) as EditorState);
	let saving = $state(false);
	let now = $state(Date.now());
	const live = $derived(mode === 'live');
	const strength = $derived(st.kind === 'strength');

	// ── draft persistence ──────────────────────────────────────────────────────
	$effect(() => {
		const snap = $state.snapshot(st);
		if (draftKey) store.set(draftKey, snap);
	});

	// ── timers ─────────────────────────────────────────────────────────────────
	let restSeconds = $state(120);
	let restEnd = $state<number | null>(null);
	let restTotal = $state(120);
	const restLeft = $derived(restEnd ? Math.max(0, Math.ceil((restEnd - now) / 1000)) : 0);

	onMount(() => {
		restSeconds = store.get<number>('restSeconds') ?? 120;
		const t = setInterval(() => {
			now = Date.now();
			if (restEnd && now >= restEnd) {
				restEnd = null;
				navigator.vibrate?.([180, 80, 180]);
				toast('Rest over — next set');
			}
		}, 250);
		return () => clearInterval(t);
	});

	function startRest() {
		restTotal = restSeconds;
		restEnd = Date.now() + restSeconds * 1000;
	}
	function adjustRest(d: number) {
		if (!restEnd) return;
		restEnd = Math.max(Date.now(), restEnd + d * 1000);
		restTotal = Math.max(restTotal + d, 5);
		restSeconds = Math.min(600, Math.max(15, restSeconds + d));
		store.set('restSeconds', restSeconds);
	}

	const elapsed = $derived(st.started_at ? Math.floor((now - st.started_at) / 1000) : 0);

	// ── exercises & sets ───────────────────────────────────────────────────────
	let pickerOpen = $state(false);
	let replaceIdx = $state<number | null>(null);

	function previous(exId: string | null, i: number): SetRow | undefined {
		return exId ? last[exId]?.sets[i] : undefined;
	}

	function addExercises(items: { id: string | null; name: string }[]) {
		if (replaceIdx != null) {
			const it = items[0];
			const ex = st.exercises[replaceIdx];
			ex.exercise_id = it.id;
			ex.name = it.name;
			replaceIdx = null;
			return;
		}
		for (const it of items) {
			st.exercises.push({ key: key(), exercise_id: it.id, name: it.name, notes: '', sets: setsFromLast(it.id ? last[it.id] : undefined) });
		}
	}

	function addSet(exIdx: number) {
		const ex = st.exercises[exIdx];
		const prev = ex.sets.at(-1);
		ex.sets.push({ ...blankSet(), weight: prev?.weight ?? null, reps: prev?.reps ?? null });
	}

	function toggleDone(exIdx: number, setIdx: number) {
		const ex = st.exercises[exIdx];
		const s = ex.sets[setIdx];
		if (s.done) {
			s.done = false;
			return;
		}
		fillFromPrevious(s, previous(ex.exercise_id, setIdx), unit);
		if (s.reps == null && s.weight == null) {
			toast('Enter reps or weight first');
			return;
		}
		s.done = true;
		if (live) startRest();
	}

	function copyPrevious(exIdx: number, setIdx: number) {
		const ex = st.exercises[exIdx];
		const p = previous(ex.exercise_id, setIdx);
		if (!p) return;
		ex.sets[setIdx].weight = toDisplay(p.weight_kg, unit);
		ex.sets[setIdx].reps = p.reps;
	}

	// set menu
	let setMenu = $state<{ ex: number; set: number } | null>(null);
	let setMenuOpen = $state(false);
	function openSetMenu(ex: number, set: number) {
		setMenu = { ex, set };
		setMenuOpen = true;
	}
	function setKind(kind: SetKind) {
		if (!setMenu) return;
		st.exercises[setMenu.ex].sets[setMenu.set].kind = kind;
		setMenuOpen = false;
	}
	function deleteSet() {
		if (!setMenu) return;
		st.exercises[setMenu.ex].sets.splice(setMenu.set, 1);
		setMenuOpen = false;
	}
	function setNumber(exIdx: number, setIdx: number): string {
		const s = st.exercises[exIdx].sets[setIdx];
		if (s.kind !== 'working') return KIND_LABEL[s.kind];
		return String(st.exercises[exIdx].sets.slice(0, setIdx + 1).filter((x) => x.kind === 'working').length);
	}

	// exercise menu
	let exMenu = $state<number | null>(null);
	let exMenuOpen = $state(false);
	let noteOpen = $state<Record<string, boolean>>({});
	function openExMenu(i: number) {
		exMenu = i;
		exMenuOpen = true;
	}
	function moveExercise(d: -1 | 1) {
		if (exMenu == null) return;
		const j = exMenu + d;
		if (j < 0 || j >= st.exercises.length) return;
		const [e] = st.exercises.splice(exMenu, 1);
		st.exercises.splice(j, 0, e);
		exMenu = j;
	}
	function removeExercise() {
		if (exMenu == null) return;
		st.exercises.splice(exMenu, 1);
		exMenuOpen = false;
	}

	// history sheet ("jump to exercise in previous workout")
	let historyOpen = $state(false);
	let history = $state<HistoryEntry[] | null>(null);
	let historyName = $state('');
	async function openHistory() {
		if (exMenu == null) return;
		const ex = st.exercises[exMenu];
		exMenuOpen = false;
		historyName = ex.name;
		history = null;
		historyOpen = true;
		if (!ex.exercise_id) {
			history = [];
			return;
		}
		history = (await attempt(() => api<HistoryEntry[]>('GET', `/api/exercises/${ex.exercise_id}/history?limit=12`))) ?? [];
	}

	// ── cardio duration fields ─────────────────────────────────────────────────
	let durH = $state<number | null>(st.duration_min != null ? Math.floor(st.duration_min / 60) : null);
	let durM = $state<number | null>(st.duration_min != null ? Math.round(st.duration_min % 60) : null);
	$effect(() => {
		st.duration_min = durH == null && durM == null ? null : (durH ?? 0) * 60 + (durM ?? 0);
	});

	// ── save / finish / discard ────────────────────────────────────────────────
	let finishOpen = $state(false);
	let discardOpen = $state(false);
	let detailsOpen = $state(false);
	let newTag = $state('');

	const doneCount = $derived(st.exercises.reduce((n, e) => n + keptSets(e, mode).length, 0));
	const unfinished = $derived(live ? st.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0) : 0);
	const volume = $derived(
		st.exercises.reduce(
			(v, e) => v + keptSets(e, mode).reduce((a, s) => a + (s.kind !== 'warmup' && s.weight != null && s.reps != null ? s.weight * s.reps : 0), 0),
			0
		)
	);

	async function save() {
		if (strength && doneCount === 0) {
			toast(live ? 'Complete at least one set' : 'Add at least one set', 'error');
			return;
		}
		saving = true;
		const input = toInput(st, mode, unit);
		const res = await attempt(() =>
			workoutId ? api<{ id: string }>('PUT', `/api/workouts/${workoutId}`, input) : api<{ id: string }>('POST', '/api/workouts', input)
		);
		saving = false;
		if (!res) return;
		if (draftKey) store.remove(draftKey);
		finishOpen = false;
		toast(workoutId ? 'Saved' : 'Workout saved', 'success');
		await goto(`/workouts/${res.id}`, { replace: true });
	}

	async function discard() {
		if (draftKey) store.remove(draftKey);
		discardOpen = false;
		if (ondiscard) ondiscard();
		else await goto(cancelHref, { replace: true });
	}

	function addTag() {
		const t = newTag.trim();
		if (t) st.tag = t;
		newTag = '';
	}
	const tagOptions = $derived([...new Set(['Strength', 'Hypertrophy', ...tags, ...(st.tag ? [st.tag] : [])])]);
</script>

<!-- Top bar -->
<div class="blur-bar pt-safe sticky top-0 z-30 -mx-4 mb-2 border-b border-separator px-2 md:top-0">
	<div class="flex h-12 items-center justify-between">
		{#if live}
			<button type="button" class="btn btn-plain btn-sm" onclick={() => (discardOpen = true)}>Discard</button>
			<div class="text-center leading-tight">
				<div class="t-foot text-label-2">{st.title || defaultTitle(st.kind, st.started_at ? new Date(st.started_at) : new Date())}</div>
				<div class="t-headline tabular">{fmtClock(elapsed)}</div>
			</div>
			<button type="button" class="btn btn-primary btn-sm" onclick={() => (finishOpen = true)}>Finish</button>
		{:else}
			{#if ondiscard}
				<button type="button" class="btn btn-plain btn-sm" onclick={discard}>Cancel</button>
			{:else}
				<a href={cancelHref} class="btn btn-plain btn-sm">Cancel</a>
			{/if}
			<div class="t-headline">{workoutId ? 'Edit workout' : 'Log workout'}</div>
			<button type="button" class="btn btn-plain btn-sm font-semibold" disabled={saving} onclick={save}>{saving ? 'Saving…' : 'Save'}</button>
		{/if}
	</div>
</div>

<!-- Title + kind -->
<input
	class="t-title w-full bg-transparent py-2 outline-none placeholder:text-label-3"
	placeholder={defaultTitle(st.kind, st.started_at ? new Date(st.started_at) : new Date())}
	bind:value={st.title}
	aria-label="Workout title"
	maxlength="200"
/>

<div class="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
	{#each WORKOUT_KINDS as k (k.value)}
		<button
			type="button"
			onclick={() => (st.kind = k.value)}
			class="t-foot shrink-0 rounded-full px-3 py-1.5 font-semibold {st.kind === k.value ? 'inverse' : 'bg-fill text-label'}"
		>
			{k.label}
		</button>
	{/each}
</div>

{#if !live}
	<div class="group mt-4">
		<label class="flex min-h-11 items-center justify-between gap-3 px-4">
			<span>Date</span>
			<input type="date" class="cell-input text-label-2" bind:value={st.date} required />
		</label>
		{#if strength}
			<label class="flex min-h-11 items-center justify-between gap-3 px-4">
				<span>Duration</span>
				<span class="flex items-center gap-1 text-label-2">
					<NumberField bind:value={durH} integer max={24} class="cell-input w-10" placeholder="0" label="Hours" />h
					<NumberField bind:value={durM} integer max={59} class="cell-input w-10" placeholder="0" label="Minutes" />m
				</span>
			</label>
		{/if}
	</div>
{/if}

{#if !strength}
	<!-- Cardio -->
	<div class="group mt-4">
		<label class="flex min-h-11 items-center justify-between gap-3 px-4">
			<span>Distance</span>
			<span class="flex items-center gap-1 text-label-2"><NumberField bind:value={st.distance_km} max={1000} class="cell-input w-20" placeholder="0.0" label="Distance in km" /> km</span>
		</label>
		{#if !live}
			<label class="flex min-h-11 items-center justify-between gap-3 px-4">
				<span>Time</span>
				<span class="flex items-center gap-1 text-label-2">
					<NumberField bind:value={durH} integer max={48} class="cell-input w-10" placeholder="0" label="Hours" />h
					<NumberField bind:value={durM} integer max={59} class="cell-input w-10" placeholder="0" label="Minutes" />m
				</span>
			</label>
		{/if}
		{#if st.distance_km && (live ? elapsed : st.duration_min)}
			<div class="flex min-h-11 items-center justify-between px-4">
				<span>Pace</span>
				<span class="text-label-2 tabular">{fmtPace(live ? elapsed : (st.duration_min ?? 0) * 60, st.distance_km * 1000)}</span>
			</div>
		{/if}
	</div>
{:else}
	<!-- Strength exercises -->
	<div class="mt-4 space-y-3">
		{#each st.exercises as ex, exIdx (ex.key)}
			{@const cols = live ? 'grid-cols-[2.25rem_1fr_4.75rem_4rem_2.5rem]' : 'grid-cols-[2.25rem_1fr_5rem_4.5rem]'}
			<div class="card overflow-hidden">
				<div class="flex items-center gap-2 px-4 pt-3 pb-1">
					<button type="button" class="t-headline min-w-0 flex-1 truncate text-left text-accent" onclick={() => openExMenu(exIdx)}>{ex.name}</button>
					<button type="button" class="-mr-2 rounded-full p-1.5 text-label-2 hover:bg-fill" aria-label="Exercise options" onclick={() => openExMenu(exIdx)}>
						<Icon name="more" size={22} stroke={3} />
					</button>
				</div>
				{#if noteOpen[ex.key] || ex.notes}
					<textarea
						class="t-sub mx-4 mb-1 w-[calc(100%-2rem)] resize-none rounded-lg bg-surface-2 px-3 py-2 outline-none placeholder:text-label-3"
						rows="1"
						placeholder="Note for this exercise"
						bind:value={ex.notes}
						maxlength="1000"
					></textarea>
				{/if}

				<div class="grid {cols} t-cap gap-x-2 px-3 pt-1 pb-1 font-semibold text-label-2 uppercase">
					<span class="text-center">Set</span>
					<span>Previous</span>
					<span class="text-center">{unit}</span>
					<span class="text-center">Reps</span>
					{#if live}<span class="flex justify-center"><Icon name="check" size={14} stroke={3} /></span>{/if}
				</div>

				{#each ex.sets as s, setIdx (s.key)}
					{@const prev = previous(ex.exercise_id, setIdx)}
					<div class="grid {cols} items-center gap-x-2 px-3 py-1 transition-colors {live && s.done ? 'bg-[color-mix(in_srgb,var(--green)_16%,transparent)]' : ''}">
						<button
							type="button"
							class="t-sub mx-auto flex h-7 min-w-7 items-center justify-center rounded-md px-1 font-semibold
								{s.kind === 'warmup' ? 'text-orange' : s.kind === 'drop' ? 'text-purple' : s.kind === 'failure' ? 'text-danger' : ''}
								{live && s.done ? '' : 'bg-fill'}"
							aria-label="Set {setIdx + 1} options"
							onclick={() => openSetMenu(exIdx, setIdx)}>{setNumber(exIdx, setIdx)}</button
						>
						<button
							type="button"
							class="t-sub truncate text-left text-label-3 tabular"
							disabled={!prev}
							onclick={() => copyPrevious(exIdx, setIdx)}
							title="Use previous"
						>
							{prev ? `${prev.weight_kg != null ? fmtWeight(prev.weight_kg, unit, { suffix: false }) : 'BW'} × ${prev.reps ?? '–'}` : '—'}
						</button>
						<NumberField
							bind:value={s.weight}
							max={2000}
							label="Weight"
							placeholder={prev?.weight_kg != null ? String(toDisplay(prev.weight_kg, unit)) : ''}
							class="t-headline w-full rounded-md bg-fill py-1 text-center outline-none placeholder:font-normal placeholder:text-label-3 focus:ring-2 focus:ring-blue {live && s.done ? 'bg-transparent' : ''}"
						/>
						<NumberField
							bind:value={s.reps}
							integer
							max={1000}
							label="Reps"
							placeholder={prev?.reps != null ? String(prev.reps) : ''}
							class="t-headline w-full rounded-md bg-fill py-1 text-center outline-none placeholder:font-normal placeholder:text-label-3 focus:ring-2 focus:ring-blue {live && s.done ? 'bg-transparent' : ''}"
						/>
						{#if live}
							<button
								type="button"
								aria-label={s.done ? 'Mark set not done' : 'Complete set'}
								aria-pressed={s.done}
								class="mx-auto flex h-8 w-9 items-center justify-center rounded-md {s.done ? 'bg-green text-white' : 'bg-fill text-label-3'}"
								onclick={() => toggleDone(exIdx, setIdx)}
							>
								<Icon name="check" size={18} stroke={3} class={s.done ? 'anim-pop' : ''} />
							</button>
						{/if}
					</div>
				{/each}

				<button type="button" class="t-sub mx-3 my-2 w-[calc(100%-1.5rem)] rounded-lg bg-fill py-1.5 font-semibold" onclick={() => addSet(exIdx)}>
					+ Add set
				</button>
			</div>
		{/each}

		<button type="button" class="btn btn-tinted btn-block" onclick={() => ((replaceIdx = null), (pickerOpen = true))}>
			<Icon name="plus" size={20} stroke={2.6} /> Add exercises
		</button>
	</div>
{/if}

<!-- Details -->
<div class="mt-6">
	<button type="button" class="t-section flex w-full items-center justify-between px-4 pb-1.5" onclick={() => (detailsOpen = !detailsOpen)} aria-expanded={detailsOpen}>
		Details
		<Icon name="chevronDown" size={16} class="transition-transform {detailsOpen ? 'rotate-180' : ''}" />
	</button>
	<div class="group">
		<div class="flex min-h-11 items-center justify-between gap-3 px-4">
			<span class="flex items-center gap-2"><Icon name={st.visibility === 'friends' ? 'people' : 'lock'} size={18} class="text-label-2" /> Share with friends</span>
			<Toggle label="Share with friends" checked={st.visibility === 'friends'} onchange={(v) => (st.visibility = v ? 'friends' : 'private')} />
		</div>
		{#if detailsOpen || st.notes}
			<textarea class="w-full resize-none bg-transparent px-4 py-3 outline-none placeholder:text-label-3" rows="3" placeholder="Notes — how did it feel?" bind:value={st.notes} maxlength="5000"></textarea>
		{/if}
		{#if detailsOpen}
			<div class="px-4 py-3">
				<p class="t-foot mb-2 text-label-2">Tag</p>
				<div class="flex flex-wrap gap-1.5">
					{#each tagOptions as t (t)}
						<button type="button" class="t-foot rounded-full px-3 py-1 font-medium {st.tag === t ? 'bg-accent text-white' : 'bg-fill'}" onclick={() => (st.tag = st.tag === t ? null : t)}>{t}</button>
					{/each}
					<input
						class="t-foot w-28 rounded-full bg-fill px-3 py-1 outline-none placeholder:text-label-3"
						placeholder="+ New tag"
						bind:value={newTag}
						maxlength="50"
						onkeydown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
						onblur={addTag}
					/>
				</div>
			</div>
		{/if}
	</div>
</div>

{#if !live && workoutId}
	<div class="mt-6">
		<button type="button" class="btn btn-danger btn-block" onclick={() => (discardOpen = true)}>Delete workout</button>
	</div>
{/if}

<!-- Rest timer pill -->
{#if live && restEnd}
	<div class="fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-30 flex justify-center px-4 md:bottom-6">
		<div class="blur-bar flex items-center gap-1 rounded-full border border-separator p-1 shadow-lg">
			<button type="button" class="t-sub rounded-full px-3 py-1.5 font-semibold" onclick={() => adjustRest(-15)}>−15</button>
			<div class="relative h-10 w-24 overflow-hidden rounded-full bg-fill">
				<div class="absolute inset-y-0 left-0 bg-accent-soft transition-[width] duration-300" style="width:{Math.min(1, restLeft / restTotal) * 100}%"></div>
				<div class="relative flex h-full flex-col items-center justify-center leading-none">
					<span class="t-cap text-label-2">Rest</span>
					<span class="t-headline tabular">{fmtClock(restLeft)}</span>
				</div>
			</div>
			<button type="button" class="t-sub rounded-full px-3 py-1.5 font-semibold" onclick={() => adjustRest(15)}>+15</button>
			<button type="button" class="t-sub rounded-full bg-fill px-3 py-1.5 font-semibold" onclick={() => (restEnd = null)}>Skip</button>
		</div>
	</div>
{/if}

<ExercisePicker bind:open={pickerOpen} {catalog} multiple={replaceIdx == null} title={replaceIdx == null ? 'Add exercises' : 'Replace exercise'} onpick={addExercises} />

<!-- Set menu -->
<Sheet bind:open={setMenuOpen} title="Set {setMenu ? setMenu.set + 1 : ''}">
	<div class="group">
		{#each ['warmup', 'working', 'drop', 'failure'] as const as k (k)}
			<button type="button" class="pressable flex min-h-11 w-full items-center justify-between px-4" onclick={() => setKind(k)}>
				{KIND_NAME[k]}
				{#if setMenu && st.exercises[setMenu.ex]?.sets[setMenu.set]?.kind === k}<Icon name="check" class="text-accent" />{/if}
			</button>
		{/each}
	</div>
	<div class="group mt-4">
		<button type="button" class="pressable flex min-h-11 w-full items-center px-4 text-danger" onclick={deleteSet}>Delete set</button>
	</div>
</Sheet>

<!-- Exercise menu -->
<Sheet bind:open={exMenuOpen} title={exMenu != null ? (st.exercises[exMenu]?.name ?? '') : ''}>
	{#if exMenu != null && st.exercises[exMenu]}
		<div class="group">
			<button type="button" class="pressable flex min-h-11 w-full items-center gap-3 px-4" onclick={openHistory}><Icon name="history" size={20} class="text-accent" /> Previous sessions</button>
			<button type="button" class="pressable flex min-h-11 w-full items-center gap-3 px-4" onclick={() => ((noteOpen[st.exercises[exMenu!].key] = true), (exMenuOpen = false))}>
				<Icon name="note" size={20} class="text-accent" /> Add note
			</button>
			<button type="button" class="pressable flex min-h-11 w-full items-center gap-3 px-4" onclick={() => ((replaceIdx = exMenu), (exMenuOpen = false), (pickerOpen = true))}>
				<Icon name="merge" size={20} class="text-accent" /> Replace exercise
			</button>
			{#if st.exercises[exMenu].exercise_id}
				<a href="/exercises/{st.exercises[exMenu].exercise_id}" class="pressable flex min-h-11 w-full items-center gap-3 px-4"><Icon name="chart" size={20} class="text-accent" /> Progress & records</a>
			{/if}
		</div>
		<div class="group mt-4">
			<button type="button" class="pressable flex min-h-11 w-full items-center gap-3 px-4 disabled:opacity-40" disabled={exMenu === 0} onclick={() => moveExercise(-1)}>
				<Icon name="chevronLeft" size={20} class="rotate-90 text-accent" /> Move up
			</button>
			<button type="button" class="pressable flex min-h-11 w-full items-center gap-3 px-4 disabled:opacity-40" disabled={exMenu === st.exercises.length - 1} onclick={() => moveExercise(1)}>
				<Icon name="chevronRight" size={20} class="rotate-90 text-accent" /> Move down
			</button>
		</div>
		<div class="group mt-4">
			<button type="button" class="pressable flex min-h-11 w-full items-center gap-3 px-4 text-danger" onclick={removeExercise}><Icon name="trash" size={20} /> Remove exercise</button>
		</div>
	{/if}
</Sheet>

<!-- Exercise history -->
<Sheet bind:open={historyOpen} title={historyName}>
	{#if history == null}
		<p class="t-sub py-8 text-center text-label-2">Loading…</p>
	{:else if history.length === 0}
		<p class="t-sub py-8 text-center text-label-2">No earlier sessions.</p>
	{:else}
		<p class="t-foot mb-2 px-4 text-label-2">Open a session to fix it — this workout stays saved as a draft.</p>
		<div class="group">
			{#each history as h (h.workout_id)}
				<a href="/workouts/{h.workout_id}" class="pressable block px-4 py-2.5">
					<span class="flex items-center justify-between">
						<span class="font-medium">{fmtDate(h.date)}</span>
						<Icon name="chevronRight" size={16} stroke={2.6} class="text-label-3" />
					</span>
					<span class="t-foot block text-label-2 tabular">
						{h.sets
							.filter((s) => s.kind !== 'warmup')
							.map((s) => `${s.weight_kg != null ? fmtWeight(s.weight_kg, unit, { suffix: false }) : 'BW'}×${s.reps ?? '–'}`)
							.join('  ·  ')}
					</span>
				</a>
			{/each}
		</div>
	{/if}
</Sheet>

<!-- Finish -->
<Sheet bind:open={finishOpen} title="Finish workout">
	<div class="grid grid-cols-3 gap-2 text-center">
		<div class="card py-3"><div class="t-cap text-label-2">Time</div><div class="t-headline tabular">{fmtClock(elapsed)}</div></div>
		<div class="card py-3"><div class="t-cap text-label-2">Sets</div><div class="t-headline tabular">{doneCount}</div></div>
		<div class="card py-3"><div class="t-cap text-label-2">Volume</div><div class="t-headline tabular">{Math.round(volume)} {unit}</div></div>
	</div>
	{#if unfinished > 0}
		<p class="t-foot mt-3 px-1 text-label-2">{unfinished} unfinished {unfinished === 1 ? 'set' : 'sets'} won't be saved.</p>
	{/if}
	<div class="group mt-4">
		<div class="flex min-h-11 items-center justify-between gap-3 px-4">
			<span>Share with friends</span>
			<Toggle label="Share with friends" checked={st.visibility === 'friends'} onchange={(v) => (st.visibility = v ? 'friends' : 'private')} />
		</div>
		<textarea class="w-full resize-none bg-transparent px-4 py-3 outline-none placeholder:text-label-3" rows="2" placeholder="Notes" bind:value={st.notes}></textarea>
	</div>
	<button type="button" class="btn btn-primary btn-block mt-5" disabled={saving} onclick={save}>{saving ? 'Saving…' : 'Save workout'}</button>
</Sheet>

<!-- Discard / delete -->
<Sheet bind:open={discardOpen} title={workoutId ? 'Delete workout?' : 'Discard workout?'}>
	<p class="t-sub px-1 text-label-2">{workoutId ? 'This deletes the workout and all its sets.' : 'Everything you logged in this session will be lost.'}</p>
	{#if workoutId}
		<button
			type="button"
			class="btn btn-danger btn-block mt-5"
			onclick={async () => {
				const r = await attempt(() => api('DELETE', `/api/workouts/${workoutId}`));
				if (r !== undefined) {
					toast('Workout deleted');
					await goto('/workouts', { replace: true });
				}
			}}>Delete</button
		>
	{:else}
		<button type="button" class="btn btn-danger btn-block mt-5" onclick={discard}>Discard</button>
	{/if}
	<button type="button" class="btn btn-gray btn-block mt-2" onclick={() => (discardOpen = false)}>Keep</button>
</Sheet>
