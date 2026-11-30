import { me, ok } from '#lib/server/http.ts';
import { deleteBodyWeight } from '#lib/server/repo/stats.ts';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = async ({ locals, params }) => {
	await deleteBodyWeight(locals.db, me(locals).id, params.id);
	return ok();
};
