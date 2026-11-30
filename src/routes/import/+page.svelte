<!-- src/routes/import/+page.svelte -->
<script lang="ts">
	import { parseText } from '#lib/parser.ts';
	import type { ParsedExercise, ParseError } from '#lib/parser.ts';
	import { createWorkout, generateId } from '#lib/storage.ts';

	let rawInput = $state('');
	let workoutTitle = $state('');
	let exercises = $state<ParsedExercise[]>([]);
	let errors = $state<ParseError[]>([]);
	let hasParsed = $state(false);
	let savedMessage = $state('');

	function handleParse() {
		const result = parseText(rawInput);
		exercises = result.exercises.map((e) => ({ ...e }));
		errors = result.errors;
		hasParsed = true;
		savedMessage = '';
	}

	async function handleSave() {
		if (exercises.length === 0) return;
		await createWorkout({
			id: generateId(),
			title: workoutTitle.trim() || 'Untitled Workout',
			date: new Date().toISOString().split('T')[0],
			notes: null,
			exercises
		});
		savedMessage = 'Workout saved!';
		rawInput = '';
		workoutTitle = '';
		exercises = [];
		errors = [];
		hasParsed = false;
	}
</script>

<div class="min-h-screen bg-neutral-950 text-white">
	<div class="mx-auto max-w-2xl space-y-6 px-6 py-10">
		<div class="flex items-center justify-between">
			<h1 class="text-2xl font-semibold tracking-tight">Import Workout</h1>
			<a
				href="/import/bulk"
				class="text-sm text-white/40 underline underline-offset-2 hover:text-white focus-visible:outline-none"
			>
				Bulk import
			</a>
		</div>

		<div class="space-y-2">
			<label
				for="workout-title"
				class="block text-xs font-medium tracking-wide text-white/50 uppercase"
			>
				Workout title <span class="text-white/30 normal-case">(optional)</span>
			</label>
			<input
				id="workout-title"
				type="text"
				bind:value={workoutTitle}
				placeholder="e.g. Push Day"
				class="w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:ring-2 focus:ring-white/20 focus:outline-none"
			/>
		</div>

		<div class="space-y-2">
			<label
				for="workout-input"
				class="block text-xs font-medium tracking-wide text-white/50 uppercase"
			>
				Paste your workout text
			</label>
			<textarea
				id="workout-input"
				bind:value={rawInput}
				rows={8}
				placeholder="Bench Press 3x8 60kg
Squat 5 x 5 100 kg
Pull ups 3x10
Curl 12kg 3x12"
				class="w-full resize-none rounded-md border border-white/10 bg-white/5 p-3 font-mono text-sm text-white placeholder:text-white/25 focus:ring-2 focus:ring-white/20 focus:outline-none"
			></textarea>
		</div>

		<button
			onclick={handleParse}
			disabled={rawInput.trim().length === 0}
			class="rounded-md bg-white px-4 py-2 text-sm font-medium text-neutral-950 hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:outline-none active:bg-white/75 disabled:cursor-not-allowed disabled:opacity-30"
		>
			Parse
		</button>

		{#if savedMessage}
			<div class="rounded-md border border-white/10 bg-white/5 p-3 text-sm text-white/80">
				{savedMessage} —
				<a href="/workouts" class="text-white underline hover:text-white/70">View workouts</a>
			</div>
		{/if}

		{#if hasParsed}
			{#if errors.length > 0}
				<div class="space-y-1 rounded-md border border-red-500/20 bg-red-500/10 p-4">
					<p class="text-sm font-semibold text-red-400">
						Could not parse {errors.length} line{errors.length > 1 ? 's' : ''}:
					</p>
					{#each errors as err (err.line)}
						<p class="font-mono text-sm text-red-400/80">"{err.line}" — {err.reason}</p>
					{/each}
				</div>
			{/if}

			{#if exercises.length > 0}
				<div class="space-y-3">
					<h2 class="text-sm font-medium tracking-wide text-white/50 uppercase">
						Parsed {exercises.length} exercise{exercises.length > 1 ? 's' : ''}
					</h2>

					{#each exercises as exercise (exercise.raw)}
						<div class="space-y-3 rounded-md border border-white/10 bg-white/5 p-4">
							<div class="space-y-1">
								<label
									for="name-{exercise.raw}"
									class="block text-xs font-medium tracking-wide text-white/40 uppercase"
								>
									Exercise name
								</label>
								<input
									id="name-{exercise.raw}"
									type="text"
									bind:value={exercise.name}
									class="w-full rounded border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white focus:ring-2 focus:ring-white/20 focus:outline-none"
								/>
							</div>

							<div class="grid grid-cols-3 gap-3">
								<div class="space-y-1">
									<label
										for="sets-{exercise.raw}"
										class="block text-xs font-medium tracking-wide text-white/40 uppercase"
										>Sets</label
									>
									<input
										id="sets-{exercise.raw}"
										type="number"
										bind:value={exercise.sets}
										min="1"
										class="w-full rounded border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white focus:ring-2 focus:ring-white/20 focus:outline-none"
									/>
								</div>
								<div class="space-y-1">
									<label
										for="reps-{exercise.raw}"
										class="block text-xs font-medium tracking-wide text-white/40 uppercase"
										>Reps</label
									>
									<input
										id="reps-{exercise.raw}"
										type="number"
										bind:value={exercise.reps}
										min="1"
										class="w-full rounded border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white focus:ring-2 focus:ring-white/20 focus:outline-none"
									/>
								</div>
								<div class="space-y-1">
									<label
										for="weight-{exercise.raw}"
										class="block text-xs font-medium tracking-wide text-white/40 uppercase"
									>
										Weight ({exercise.unit ?? 'bodyweight'})
									</label>
									<input
										id="weight-{exercise.raw}"
										type="number"
										bind:value={exercise.weight}
										min="0"
										step="0.5"
										placeholder="—"
										disabled={exercise.weight === null}
										class="w-full rounded border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white focus:ring-2 focus:ring-white/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-30"
									/>
								</div>
							</div>
						</div>
					{/each}

					<button
						onclick={handleSave}
						class="w-full rounded-md bg-white px-4 py-2 text-sm font-medium text-neutral-950 hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:outline-none active:bg-white/75"
					>
						Save workout
					</button>
				</div>
			{/if}

			{#if exercises.length === 0 && errors.length === 0}
				<p class="text-sm text-white/40">Nothing to show — try pasting some exercises.</p>
			{/if}
		{/if}
	</div>
</div>
