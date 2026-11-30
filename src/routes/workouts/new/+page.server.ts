import { me } from '#lib/server/http.ts';
import { lastSetsByExercise, listExercises } from '#lib/server/repo/exercises.ts';
import { listTemplates } from '#lib/server/repo/templates.ts';
import { listTags } from '#lib/server/repo/workouts.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const user = me(locals);
	const [catalog, last, templates, tags] = await Promise.all([
		listExercises(locals.db, user.id),
		lastSetsByExercise(locals.db, user.id),
		listTemplates(locals.db, user.id),
		listTags(locals.db, user.id)
	]);
	return { catalog, last, templates, tags };
};
