<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { fetchWorkouts, updateWorkout } from '#lib/storage.ts';
	import type { Workout, SetRow } from '#lib/storage.ts';
	import type { WeightUnit } from '#lib/parser.ts';
	import { page } from '$app/state';
	import { beforeNavigate, goto } from '$app/navigation';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';

	const id = page.params.id;
	const fmt = (d: string) =>
		new Date(d + 'T00:00:00').toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric'
		});

	let allWorkouts = $state<Workout[]>([]);
	let workout = $state<Workout | null>(null);
	let loading = $state(true);
	let error = $state('');
	let editing = $state(false);
	let saving = $state(false);

	// Unsaved-changes guard
	let editSnapshot = '';
	let allowNavigation = false;
	let pendingNav = $state<string | null>(null);
	let showUnsavedModal = $state(false);

	function snapshotEdit() {
		return JSON.stringify({
			editTitle,
			editDate,
			editNotes,
			editTag,
			editDuration,
			editVisibility,
			editExercises
		});
	}

	const TAGS = ['Strength', 'Hypertrophy'];

	type EditExercise = { _key: number; name: string; unit: string; setRows: SetRow[] };
	let editTitle = $state('');
	let editDate = $state('');
	let editNotes = $state('');
	let editTag = $state<string | null>(null);
	let editDuration = $state<number | null>(null);
	let editVisibility = $state<'private' | 'public'>('private');
	let editExercises = $state<EditExercise[]>([]);
	let nextKey = 0;

	// Unique exercise names for the autocomplete dropdown (skips cardio).
	const exerciseNameSuggestions = $derived(() => {
		const names = new SvelteSet<string>();
		for (const w of allWorkouts) {
			for (const e of w.exercises) {
				if (e.set_data) {
					try {
						const parsed = JSON.parse(e.set_data);
						if (parsed && parsed.cardio) continue;
					} catch {
						/* ignore */
					}
				}
				const trimmed = e.name.trim();
				if (trimmed) names.add(trimmed);
			}
		}
		return [...names].sort((a, b) => a.localeCompare(b));
	});

	const SUGGESTION_LIMIT = 6;
	let activeNameKey = $state<string | null>(null);

	function suggestionsFor(query: string): string[] {
		const q = query.trim().toLowerCase();
		if (!q) return [];

		return exerciseNameSuggestions()
			.filter((n) => n.toLowerCase() !== q && n.toLowerCase().startsWith(q))
			.slice(0, SUGGESTION_LIMIT);
	}

	const prMap = $derived(() => {
		const map = new SvelteMap<string, number>();
		for (const w of allWorkouts) {
			for (const e of w.exercises) {
				if (e.weight !== null) {
					const best = map.get(e.name) ?? 0;
					if (e.weight > best) map.set(e.name, e.weight);
				}
			}
		}
		return map;
	});

	const totalVolume = $derived(() => {
		if (!workout) return 0;
		return workout.exercises.reduce((sum, e) => {
			if (e.set_data) {
				const parsed = JSON.parse(e.set_data);
				if (parsed.cardio) return sum;
				const rows: SetRow[] = parsed;
				return (
					sum +
					rows.reduce(
						(s, r) => (r.weight !== null && r.reps !== null ? s + r.reps * r.weight : s),
						0
					)
				);
			}
			return e.weight !== null ? sum + e.sets * e.reps * e.weight : sum;
		}, 0);
	});

	async function load() {
		try {
			allWorkouts = await fetchWorkouts();
			workout = allWorkouts.find((w) => w.id === id) ?? null;
			if (!workout) {
				const res = await fetch(`/api/workouts/${id}`);
				if (res.ok) workout = await res.json();
			}
		} catch {
			error = 'Could not load workout.';
		} finally {
			loading = false;
		}
	}

	function startEdit() {
		if (!workout) return;
		nextKey = workout.exercises.length;
		editTitle = workout.title;
		editDate = workout.date;
		editNotes = workout.notes ?? '';
		editTag = workout.tag ?? null;
		editDuration = workout.duration_minutes ?? null;
		editVisibility = workout.visibility ?? 'private';
		editExercises = workout.exercises.map((e, i) => ({
			_key: i,
			name: e.name,
			unit: e.unit ?? 'kg',
			setRows: e.set_data
				? (JSON.parse(e.set_data) as SetRow[])
				: Array.from({ length: e.sets }, () => ({ reps: e.reps, weight: e.weight }))
		}));
		editing = true;
		editSnapshot = snapshotEdit();
	}

	function cancelEdit() {
		editing = false;
	}

	beforeNavigate(({ cancel, to, shallow, type }) => {
		if (shallow && type === 'goto') return;
		if (allowNavigation) return;
		if (!editing) return;
		if (snapshotEdit() === editSnapshot) return; // no changes
		if (!to) return;
		cancel();
		pendingNav = to.url.pathname + to.url.search;
		showUnsavedModal = true;
	});

	async function saveAndLeave() {
		await saveEdit();
		if (error) {
			showUnsavedModal = false;
			return;
		}
		allowNavigation = true;
		if (pendingNav) goto(pendingNav);
	}

	function discardAndLeave() {
		allowNavigation = true;
		showUnsavedModal = false;
		if (pendingNav) goto(pendingNav);
	}

	function stayOnPage() {
		showUnsavedModal = false;
		pendingNav = null;
	}

	// Lock page scroll while the unsaved-changes modal is open
	$effect(() => {
		if (typeof document === 'undefined') return;
		document.body.style.overflow = showUnsavedModal ? 'hidden' : '';
		return () => {
			document.body.style.overflow = '';
		};
	});

	// Move the modal node out of the .page-fade wrapper (which applies a
	// transform and breaks `position: fixed` relative to the viewport)
	function portal(node: HTMLElement) {
		document.body.appendChild(node);
		return {
			destroy() {
				node.remove();
			}
		};
	}

	// Drag state
	let dragSrcIdx = $state<number | null>(null);
	let dragOverIdx = $state<number | null>(null);
	let touchSrcIdx: number | null = null;

	function moveDrag(from: number, to: number) {
		if (from === to) return;
		const arr = [...editExercises];
		const [item] = arr.splice(from, 1);
		arr.splice(to, 0, item);
		editExercises = arr;
	}

	function onDragStart(i: number, e: DragEvent) {
		dragSrcIdx = i;
		e.dataTransfer!.effectAllowed = 'move';
	}

	function onDragOver(i: number, e: DragEvent) {
		e.preventDefault();
		dragOverIdx = i;
	}

	function onDrop(i: number) {
		if (dragSrcIdx !== null) moveDrag(dragSrcIdx, i);

		dragSrcIdx = null;
		dragOverIdx = null;
	}

	function onDragEnd() {
		dragSrcIdx = null;
		dragOverIdx = null;
	}

	function onTouchStart(i: number) {
		touchSrcIdx = i;
		dragSrcIdx = i;
	}

	let touchMoveHandler: ((e: TouchEvent) => void) | null = null;
	let touchEndHandler: (() => void) | null = null;

	onMount(() => {
		touchMoveHandler = (e: TouchEvent) => {
			if (touchSrcIdx === null) return;
			e.preventDefault();
			const touch = e.touches[0];
			const card = (
				document.elementFromPoint(touch.clientX, touch.clientY) as HTMLElement | null
			)?.closest('[data-exidx]') as HTMLElement | null;
			if (card?.dataset.exidx !== undefined) dragOverIdx = parseInt(card.dataset.exidx);
		};
		touchEndHandler = () => {
			if (touchSrcIdx !== null && dragOverIdx !== null && touchSrcIdx !== dragOverIdx)
				moveDrag(touchSrcIdx, dragOverIdx);
			touchSrcIdx = null;
			dragSrcIdx = null;
			dragOverIdx = null;
		};
		document.addEventListener('touchmove', touchMoveHandler, { passive: false });
		document.addEventListener('touchend', touchEndHandler);
	});

	onDestroy(() => {
		if (touchMoveHandler) document.removeEventListener('touchmove', touchMoveHandler);
		if (touchEndHandler) document.removeEventListener('touchend', touchEndHandler);
	});

	function removeExercise(key: number) {
		editExercises = editExercises.filter((e) => e._key !== key);
	}

	function addExercise() {
		editExercises = [
			...editExercises,
			{
				_key: nextKey++,
				name: '',
				unit: 'kg',
				setRows: [
					{ reps: 8, weight: null },
					{ reps: 8, weight: null },
					{ reps: 8, weight: null }
				]
			}
		];
	}

	function addSet(ex: EditExercise) {
		const last = ex.setRows[ex.setRows.length - 1];
		ex.setRows = [...ex.setRows, { reps: last?.reps ?? 8, weight: last?.weight ?? null }];
	}

	function removeSet(ex: EditExercise, i: number) {
		if (ex.setRows.length === 1) return;
		ex.setRows = ex.setRows.filter((_, idx) => idx !== i);
	}

	function maxWeight(setRows: SetRow[]): number | null {
		const weights = setRows.map((s) => s.weight).filter((w) => w !== null) as number[];
		return weights.length > 0 ? Math.max(...weights) : null;
	}

	async function saveEdit() {
		if (!workout) return;
		saving = true;
		try {
			const exercises = editExercises.map((e) => {
				const w = maxWeight(e.setRows);
				return {
					name: e.name,
					sets: e.setRows.length,
					reps: e.setRows[0]?.reps ?? 0,
					weight: w,
					unit: w !== null ? (e.unit as WeightUnit) : null,
					raw: '',
					set_data: JSON.stringify(e.setRows)
				};
			});
			await updateWorkout({
				...workout,
				title: editTitle.trim() || 'Untitled Workout',
				date: editDate,
				notes: editNotes.trim() || null,
				tag: editTag,
				duration_minutes: editDuration,
				visibility: editVisibility,
				exercises
			});
			await load();
			editing = false;
		} catch {
			error = 'Could not save changes.';
		} finally {
			saving = false;
		}
	}

	function noExp(e: KeyboardEvent) {
		if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault();
	}

	function noExpNoDot(e: KeyboardEvent) {
		if (['e', 'E', '+', '-', '.'].includes(e.key)) e.preventDefault();
	}

	load();
</script>

<!-- src/routes/workouts/[id]/+page.svelte -->

<svelte:head>
	<title>{workout ? workout.title : 'Workout'}</title>
</svelte:head>

<div class="min-h-screen bg-neutral-950 text-white">
	<div class="mx-auto max-w-2xl space-y-6 px-6 py-10">
		<a
			href="/workouts"
			class="inline-flex items-center gap-1 rounded text-sm text-white/40 hover:text-white focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none active:text-white/60"
		>
			← Back
		</a>

		{#if loading}
			<div class="animate-pulse space-y-4">
				<div class="space-y-2">
					<div class="h-7 w-48 rounded bg-white/10"></div>
					<div class="h-3 w-24 rounded bg-white/5"></div>
				</div>
				<div class="rounded-md border border-white/10 bg-white/5">
					<div class="border-b border-white/10 px-4 py-3">
						<div class="h-3 w-24 rounded bg-white/10"></div>
					</div>
					<div class="divide-y divide-white/5">
						{#each [1, 2, 3, 4] as i (i)}
							<div class="space-y-2 px-4 py-3">
								<div class="h-4 w-32 rounded bg-white/10"></div>
								<div class="h-3 w-24 rounded bg-white/5"></div>
							</div>
						{/each}
					</div>
				</div>
			</div>
		{:else if error}
			<p class="text-sm text-red-400">{error}</p>
		{:else if !workout}
			<div class="rounded-md border border-white/10 bg-white/5 p-8 text-center">
				<p class="text-sm text-white/50">Workout not found.</p>
				<p class="mt-2 text-sm">
					<a href="/workouts" class="text-white underline hover:text-white/70"
						>Go back to workouts</a
					>
				</p>
			</div>
		{:else if editing}
			<!-- ── Edit mode ── -->
			<div class="space-y-5">
				<div class="space-y-1.5">
					<label
						for="edit-title"
						class="block text-xs font-medium tracking-wide text-white/40 uppercase">Title</label
					>
					<input
						id="edit-title"
						type="text"
						bind:value={editTitle}
						class="w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:ring-2 focus:ring-white/20 focus:outline-none"
					/>
				</div>

				<div class="space-y-1.5">
					<label
						for="edit-date"
						class="block text-xs font-medium tracking-wide text-white/40 uppercase">Date</label
					>
					<input
						id="edit-date"
						type="date"
						bind:value={editDate}
						class="w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-white scheme-dark focus:ring-2 focus:ring-white/20 focus:outline-none"
					/>
				</div>

				<div class="space-y-1.5">
					<p class="text-xs font-medium tracking-wide text-white/40 uppercase">Visibility</p>
					<div class="flex gap-2">
						<button
							onclick={() => (editVisibility = 'private')}
							class="rounded px-3 py-1.5 text-sm font-medium focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none
                {editVisibility === 'private'
								? 'bg-white text-neutral-950'
								: 'border border-white/10 bg-white/5 text-white/50 hover:bg-white/10 hover:text-white active:bg-white/5'}"
							>🔒 Private</button
						>
						<button
							onclick={() => (editVisibility = 'public')}
							class="rounded px-3 py-1.5 text-sm font-medium focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none
                {editVisibility === 'public'
								? 'bg-white text-neutral-950'
								: 'border border-white/10 bg-white/5 text-white/50 hover:bg-white/10 hover:text-white active:bg-white/5'}"
							>👥 Friends</button
						>
					</div>
				</div>

				<div class="space-y-1.5">
					<label
						for="edit-duration"
						class="block text-xs font-medium tracking-wide text-white/40 uppercase"
						>Duration (min)</label
					>
					<input
						id="edit-duration"
						type="number"
						inputmode="numeric"
						min="0"
						max="1440"
						placeholder="e.g. 60"
						value={editDuration ?? ''}
						oninput={(e) => {
							const v = (e.target as HTMLInputElement).valueAsNumber;
							editDuration = isNaN(v) ? null : v;
						}}
						onkeydown={noExpNoDot}
						class="w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:ring-2 focus:ring-white/20 focus:outline-none"
					/>
				</div>

				<div class="space-y-1.5">
					<label
						for="edit-notes"
						class="block text-xs font-medium tracking-wide text-white/40 uppercase">Notes</label
					>
					<textarea
						id="edit-notes"
						bind:value={editNotes}
						rows="3"
						placeholder="How did the session feel?"
						class="w-full resize-none rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:ring-2 focus:ring-white/20 focus:outline-none"
					></textarea>
				</div>

				<div class="space-y-1.5">
					<p class="text-xs font-medium tracking-wide text-white/40 uppercase">Tag</p>
					<div class="flex flex-wrap gap-2">
						{#each TAGS as t (t)}
							<button
								onclick={() => (editTag = editTag === t ? null : t)}
								class="rounded px-3 py-1.5 text-sm font-medium focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none
                  {editTag === t
									? 'bg-white text-neutral-950'
									: 'border border-white/10 bg-white/5 text-white/50 hover:bg-white/10 hover:text-white active:bg-white/5'}"
								>{t}</button
							>
						{/each}
					</div>
				</div>

				<div class="space-y-3">
					<p class="text-xs font-medium tracking-wide text-white/40 uppercase">Exercises</p>

					{#each editExercises as exercise, exIdx (exercise._key)}
						<div
							class="space-y-3 rounded-md border p-4
                {dragOverIdx === exIdx && dragSrcIdx !== exIdx
								? 'border-white/30 bg-white/8'
								: dragSrcIdx === exIdx
									? 'border-white/10 bg-white/3 opacity-50'
									: 'border-white/10 bg-white/5'}"
							role="listitem"
							draggable="true"
							data-exidx={exIdx}
							ondragstart={(e) => onDragStart(exIdx, e)}
							ondragover={(e) => onDragOver(exIdx, e)}
							ondrop={() => onDrop(exIdx)}
							ondragend={onDragEnd}
						>
							<!-- Name + unit + remove -->
							<div class="flex items-start gap-2">
								<button
									class="mt-5 cursor-grab touch-none text-white/20 select-none hover:text-white/50 focus-visible:outline-none active:cursor-grabbing"
									aria-label="Drag to reorder"
									ontouchstart={() => onTouchStart(exIdx)}>⠿</button
								>
								<div class="relative flex-1 space-y-1">
									<label
										for="edit-name-{exercise._key}"
										class="block text-xs font-medium tracking-wide text-white/40 uppercase"
										>Name</label
									>
									<input
										id="edit-name-{exercise._key}"
										type="text"
										bind:value={exercise.name}
										autocomplete="off"
										onfocus={() => (activeNameKey = `ex-${exercise._key}`)}
										oninput={() => (activeNameKey = `ex-${exercise._key}`)}
										onblur={() => {
											if (activeNameKey === `ex-${exercise._key}`) activeNameKey = null;
										}}
										class="w-full rounded border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white focus:ring-2 focus:ring-white/20 focus:outline-none"
									/>
									{#if activeNameKey === `ex-${exercise._key}`}
										{@const suggestions = suggestionsFor(exercise.name)}
										{#if suggestions.length > 0}
											<ul
												class="absolute top-full right-0 left-0 z-20 mt-1 max-h-56 divide-y divide-white/5 overflow-y-auto rounded-md border border-white/10 bg-neutral-900 shadow-lg"
											>
												{#each suggestions as name (name)}
													<li>
														<button
															type="button"
															onmousedown={(e) => {
																e.preventDefault();
																exercise.name = name;
																activeNameKey = null;
															}}
															class="w-full px-3 py-2 text-left text-sm text-white/80 hover:bg-white/10 hover:text-white focus-visible:bg-white/10 focus-visible:outline-none"
															>{name}</button
														>
													</li>
												{/each}
											</ul>
										{/if}
									{/if}
								</div>
								<div class="space-y-1">
									<label
										for="edit-unit-{exercise._key}"
										class="block text-xs font-medium tracking-wide text-white/40 uppercase"
										>Unit</label
									>
									<select
										id="edit-unit-{exercise._key}"
										bind:value={exercise.unit}
										class="rounded border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white focus:ring-2 focus:ring-white/20 focus:outline-none"
									>
										<option value="kg" class="bg-neutral-900">kg</option>
										<option value="lbs" class="bg-neutral-900">lbs</option>
									</select>
								</div>
								<button
									onclick={() => removeExercise(exercise._key)}
									class="mt-5 text-lg leading-none text-white/20 hover:text-red-400 focus-visible:outline-none active:text-red-500"
									aria-label="Remove exercise">×</button
								>
							</div>

							<!-- Set rows -->
							<div class="space-y-2">
								<div class="grid grid-cols-[2rem_1fr_1fr_1.5rem] gap-2 px-1">
									<span></span>
									<span class="text-xs font-medium tracking-wide text-white/40 uppercase">Reps</span
									>
									<span class="text-xs font-medium tracking-wide text-white/40 uppercase"
										>Weight</span
									>
									<span></span>
								</div>

								{#each exercise.setRows as row, i (i)}
									<div class="grid grid-cols-[2rem_1fr_1fr_1.5rem] items-center gap-2">
										<span class="text-right text-xs text-white/30 tabular-nums">{i + 1}</span>
										<input
											type="number"
											inputmode="numeric"
											bind:value={row.reps}
											min="1"
											onkeydown={noExpNoDot}
											class="w-full rounded border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white focus:ring-2 focus:ring-white/20 focus:outline-none"
										/>
										<input
											type="number"
											inputmode="decimal"
											min="0"
											step="0.5"
											placeholder="—"
											value={row.weight ?? ''}
											oninput={(e) => {
												const v = (e.target as HTMLInputElement).valueAsNumber;
												row.weight = isNaN(v) ? null : v;
											}}
											onkeydown={noExp}
											class="w-full rounded border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white placeholder:text-white/30 focus:ring-2 focus:ring-white/20 focus:outline-none"
										/>
										<button
											onclick={() => removeSet(exercise, i)}
											disabled={exercise.setRows.length === 1}
											class="text-base leading-none text-white/20 hover:text-red-400 focus-visible:outline-none active:text-red-500 disabled:cursor-not-allowed disabled:opacity-0"
											aria-label="Remove set">×</button
										>
									</div>
								{/each}

								<button
									onclick={() => addSet(exercise)}
									class="w-full rounded border border-dashed border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/40 hover:bg-white/10 hover:text-white focus-visible:outline-none active:bg-white/5"
								>
									+ Add set
								</button>
							</div>
						</div>
					{/each}

					<button
						onclick={addExercise}
						class="w-full rounded-md border border-dashed border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white/40 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:outline-none active:bg-white/5"
					>
						+ Add exercise
					</button>
				</div>

				<div class="flex gap-3">
					<button
						onclick={saveEdit}
						disabled={saving}
						class="rounded-md bg-white px-4 py-2 text-sm font-medium text-neutral-950 hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:outline-none active:bg-white/75 disabled:cursor-not-allowed disabled:opacity-40"
					>
						{saving ? 'Saving…' : 'Save changes'}
					</button>
					<button
						onclick={cancelEdit}
						class="rounded-md border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white/70 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none active:bg-white/5"
					>
						Cancel
					</button>
				</div>
			</div>
		{:else}
			<!-- ── View mode ── -->
			<div class="flex items-start justify-between">
				<div class="space-y-1">
					<h1 class="text-2xl font-semibold tracking-tight">{workout.title}</h1>
					<div class="flex items-center gap-2">
						<p class="text-sm text-white/30">{fmt(workout.date)}</p>
						{#if workout.duration_minutes}
							<p class="text-sm text-white/30">· {workout.duration_minutes} min</p>
						{/if}
						{#if workout.tag}
							<span
								class="rounded border border-white/10 bg-white/10 px-1.5 py-0.5 text-xs font-medium text-white/60"
								>{workout.tag}</span
							>
						{/if}
						{#if workout.visibility === 'public'}
							<span
								class="rounded border border-white/10 bg-white/10 px-1.5 py-0.5 text-xs font-medium text-white/60"
								>👥 Friends</span
							>
						{/if}
					</div>
				</div>
				<div class="flex gap-2">
					<a
						href="/workouts/{workout.id}/save-template"
						class="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white/60 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none active:bg-white/5"
					>
						Use as template
					</a>
					<button
						onclick={startEdit}
						class="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white/60 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none active:bg-white/5"
					>
						Edit
					</button>
				</div>
			</div>

			{#if workout.notes}
				<div class="rounded-md border border-white/10 bg-white/5 px-4 py-3">
					<p class="mb-1.5 text-xs font-medium tracking-wide text-white/40 uppercase">Notes</p>
					<p class="text-sm whitespace-pre-wrap text-white/70">{workout.notes}</p>
				</div>
			{/if}

			<div class="rounded-md border border-white/10 bg-white/5">
				<div class="flex items-center justify-between border-b border-white/10 px-4 py-3">
					<p class="text-xs font-medium tracking-wide text-white/40 uppercase">
						{workout.exercises.length} exercise{workout.exercises.length > 1 ? 's' : ''}
					</p>
					{#if totalVolume() > 0}
						<p class="text-xs text-white/30">{totalVolume().toLocaleString()} kg total volume</p>
					{/if}
				</div>
				<ul class="divide-y divide-white/5">
					{#each workout.exercises as exercise, i (i)}
						{@const isPR =
							exercise.weight !== null && exercise.weight === prMap().get(exercise.name)}
						<li class="space-y-1 px-4 py-3">
							<div class="flex items-center gap-2">
								<p class="font-medium text-white">{exercise.name}</p>
								{#if isPR}
									<span
										class="rounded border border-amber-500/25 bg-amber-500/15 px-1.5 py-0.5 text-xs font-semibold text-amber-400"
										>PR</span
									>
								{/if}
							</div>
							{#if exercise.set_data}
								{@const parsed = JSON.parse(exercise.set_data)}
								{#if parsed.cardio}
									{@const { distanceKm, timeSeconds } = parsed}
									{@const pSec = timeSeconds / distanceKm}
									<div class="flex gap-6 text-sm text-white/40">
										<span>{distanceKm} km</span>
										<span
											>{Math.floor(timeSeconds / 60)}:{String(timeSeconds % 60).padStart(
												2,
												'0'
											)}</span
										>
										<span
											>{Math.floor(pSec / 60)}:{String(Math.round(pSec % 60)).padStart(
												2,
												'0'
											)}/km</span
										>
									</div>
								{:else}
									{@const rows = parsed as SetRow[]}
									<div class="space-y-0.5">
										{#each rows as row, si (si)}
											<p class="text-sm text-white/40">
												Set {si + 1}: {row.reps} reps{row.weight !== null
													? ` @ ${row.weight}${exercise.unit}`
													: ' · bodyweight'}
											</p>
										{/each}
									</div>
								{/if}
							{:else}
								<p class="text-sm text-white/40">
									{exercise.sets} sets × {exercise.reps} reps{exercise.weight !== null
										? ` · ${exercise.weight}${exercise.unit}`
										: ' · bodyweight'}
								</p>
							{/if}
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	</div>
</div>

{#if showUnsavedModal}
	<div use:portal class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-6">
		<div
			class="relative w-full max-w-sm space-y-4 rounded-md border border-white/10 bg-neutral-900 p-5 shadow-2xl"
		>
			<button
				onclick={stayOnPage}
				disabled={saving}
				aria-label="Close"
				class="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded text-lg leading-none text-white/40 hover:text-white focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none active:text-white/60 disabled:opacity-40"
				>×</button
			>
			<div class="space-y-1 pr-6">
				<p class="text-base font-semibold text-white">Unsaved changes</p>
				<p class="text-sm text-white/50">Do you want to save your changes before leaving?</p>
			</div>
			<div class="flex flex-col gap-2">
				<button
					onclick={saveAndLeave}
					disabled={saving}
					class="w-full rounded-md bg-white px-4 py-2 text-sm font-medium text-neutral-950 hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:outline-none active:bg-white/75 disabled:cursor-not-allowed disabled:opacity-40"
				>
					{saving ? 'Saving…' : 'Save & leave'}
				</button>
				<button
					onclick={discardAndLeave}
					disabled={saving}
					class="w-full rounded-md border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white/70 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:outline-none active:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
				>
					Discard changes
				</button>
			</div>
		</div>
	</div>
{/if}
