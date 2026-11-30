import { me, ok } from '#lib/server/http.ts';
import { exerciseHistory } from '#lib/server/repo/exercises.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params, url }) => {
	const limit = Math.min(100, Number(url.searchParams.get('limit')) || 10);
	return ok(await exerciseHistory(locals.db, me(locals).id, params.id, limit));
};
