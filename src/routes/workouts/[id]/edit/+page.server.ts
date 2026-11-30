import { error } from '@sveltejs/kit';
import { me } from '#lib/server/http.ts';
import { lastSetsByExercise, listExercises } from '#lib/server/repo/exercises.ts';
import { getWorkout, listTags } from '#lib/server/repo/workouts.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const user = me(locals);
	const workout = await getWorkout(locals.db, params.id);
	if (!workout || workout.user_id !== user.id) error(404, 'Workout not found');
	const [catalog, last, tags] = await Promise.all([
		listExercises(locals.db, user.id),
		lastSetsByExercise(locals.db, user.id, workout.id),
		listTags(locals.db, user.id)
	]);
	return { workout, catalog, last, tags };
};
