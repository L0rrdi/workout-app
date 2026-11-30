import { error } from '@sveltejs/kit';
import { exercisePatch } from '#lib/domain/schemas.ts';
import { parse, readJson } from '#lib/server/db.ts';
import { me, ok } from '#lib/server/http.ts';
import { deleteExercise, getExercise, updateExercise } from '#lib/server/repo/exercises.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
	const ex = await getExercise(locals.db, me(locals).id, params.id);
	if (!ex) error(404, 'Exercise not found');
	return ok(ex);
};

export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	await updateExercise(locals.db, me(locals).id, params.id, parse(exercisePatch, await readJson(request)));
	return ok();
};

export const DELETE: RequestHandler = async ({ locals, params }) => {
	await deleteExercise(locals.db, me(locals).id, params.id);
	return ok();
};
