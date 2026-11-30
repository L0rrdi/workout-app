import { commentInput } from '#lib/domain/schemas.ts';
import { parse, readJson } from '#lib/server/db.ts';
import { me, ok } from '#lib/server/http.ts';
import { addComment, listComments } from '#lib/server/repo/social.ts';
import { getVisibleWorkout } from '#lib/server/repo/workouts.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	await getVisibleWorkout(locals.db, me(locals), params.id);
	return ok(await listComments(locals.db, params.id));
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
	const user = me(locals);
	await getVisibleWorkout(locals.db, user, params.id);
	const { body } = parse(commentInput, await readJson(request));
	await addComment(locals.db, user.id, params.id, body);
	return ok(await listComments(locals.db, params.id), 201);
};
