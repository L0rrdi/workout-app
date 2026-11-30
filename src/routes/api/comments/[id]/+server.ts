import { me, ok } from '#lib/server/http.ts';
import { deleteComment } from '#lib/server/repo/social.ts';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = async ({ locals, params }) => {
	await deleteComment(locals.db, me(locals).id, params.id);
	return ok();
};
