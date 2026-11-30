import { z } from 'zod';
import { workoutInput } from '#lib/domain/schemas.ts';
import { parse, readJson } from '#lib/server/db.ts';
import { me, ok } from '#lib/server/http.ts';
import { deleteWorkout, getVisibleWorkout, saveWorkout, setVisibility } from '#lib/server/repo/workouts.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => ok(await getVisibleWorkout(locals.db, me(locals), params.id));

export const PUT: RequestHandler = async ({ locals, params, request }) => {
	const input = parse(workoutInput, await readJson(request));
	await saveWorkout(locals.db, me(locals).id, input, { id: params.id });
	return ok({ id: params.id });
};

export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	const { visibility } = parse(z.object({ visibility: z.enum(['private', 'friends']) }), await readJson(request));
	await setVisibility(locals.db, me(locals).id, params.id, visibility);
	return ok();
};

export const DELETE: RequestHandler = async ({ locals, params }) => {
	await deleteWorkout(locals.db, me(locals).id, params.id);
	return ok();
};
