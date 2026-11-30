import { error } from '@sveltejs/kit';
import { me } from '#lib/server/http.ts';
import { exerciseHistory, getExercise } from '#lib/server/repo/exercises.ts';
import { e1rmSeries } from '#lib/server/repo/stats.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const user = me(locals);
	const exercise = await getExercise(locals.db, user.id, params.id);
	if (!exercise) error(404, 'Exercise not found');
	const [history, series] = await Promise.all([exerciseHistory(locals.db, user.id, params.id, 200), e1rmSeries(locals.db, user.id, params.id)]);
	return { exercise, history, series };
};
