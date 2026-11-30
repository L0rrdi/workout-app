import { workoutInput } from '#lib/domain/schemas.ts';
import { parse, readJson } from '#lib/server/db.ts';
import { me, ok } from '#lib/server/http.ts';
import { listWorkouts, saveWorkout } from '#lib/server/repo/workouts.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
	const user = me(locals);
	const limit = Math.min(200, Number(url.searchParams.get('limit')) || 50);
	const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
	return ok(await listWorkouts(locals.db, user.id, { limit, offset, q: url.searchParams.get('q') ?? undefined }));
};

export const POST: RequestHandler = async ({ locals, request }) => {
	const user = me(locals);
	const input = parse(workoutInput, await readJson(request));
	return ok({ id: await saveWorkout(locals.db, user.id, input) }, 201);
};
