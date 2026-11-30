import { error } from '@sveltejs/kit';
import { me, ok } from '#lib/server/http.ts';
import { kudosList, toggleKudos } from '#lib/server/repo/social.ts';
import { getVisibleWorkout } from '#lib/server/repo/workouts.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	await getVisibleWorkout(locals.db, me(locals), params.id);
	return ok(await kudosList(locals.db, params.id));
};

/** Toggle kudos. You can't give kudos to your own workout. */
export const POST: RequestHandler = async ({ locals, params }) => {
	const user = me(locals);
	const w = await getVisibleWorkout(locals.db, user, params.id);
	if (w.user_id === user.id) error(400, "You can't give kudos to yourself");
	return ok(await toggleKudos(locals.db, user.id, params.id));
};
