import { exerciseInput } from '#lib/domain/schemas.ts';
import { parse, readJson } from '#lib/server/db.ts';
import { me, ok } from '#lib/server/http.ts';
import { createExercise, listExercises } from '#lib/server/repo/exercises.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) =>
	ok(await listExercises(locals.db, me(locals).id, { includeArchived: url.searchParams.has('archived') }));

export const POST: RequestHandler = async ({ locals, request }) => {
	const input = parse(exerciseInput, await readJson(request));
	return ok({ id: await createExercise(locals.db, me(locals).id, input) }, 201);
};
