import { me } from '#lib/server/http.ts';
import { first } from '#lib/server/db.ts';
import { kudosList, listComments } from '#lib/server/repo/social.ts';
import { getVisibleWorkout, workoutPrs } from '#lib/server/repo/workouts.ts';
import type { PublicUser } from '#lib/domain/types.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const viewer = me(locals);
	const workout = await getVisibleWorkout(locals.db, viewer, params.id);
	const [owner, prs, kudos, comments] = await Promise.all([
		first<PublicUser>(locals.db, 'SELECT id, name, picture FROM users WHERE id = ?', workout.user_id),
		workoutPrs(locals.db, workout),
		kudosList(locals.db, workout.id),
		listComments(locals.db, workout.id)
	]);
	return { workout, owner: owner!, prs, kudos, comments, isOwner: workout.user_id === viewer.id };
};
