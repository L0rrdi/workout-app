<script lang="ts">
	import WorkoutEditor from '#lib/ui/WorkoutEditor.svelte';
	import { fromWorkout } from '#lib/client/editor.ts';

	let { data } = $props();
</script>

<svelte:head><title>Edit {data.workout.title} · Workout</title></svelte:head>

{#key data.workout.id}
	<WorkoutEditor
		mode="edit"
		initial={fromWorkout(data.workout, data.user!.unit)}
		catalog={data.catalog}
		last={data.last}
		unit={data.user!.unit}
		tags={data.tags}
		workoutId={data.workout.id}
		cancelHref="/workouts/{data.workout.id}"
	/>
{/key}
