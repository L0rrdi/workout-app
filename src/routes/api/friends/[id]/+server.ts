import { me, ok } from '#lib/server/http.ts';
import { acceptRequest, removeFriendship } from '#lib/server/repo/social.ts';
import type { RequestHandler } from './$types';

/** Accept an incoming request (id = friendship id). */
export const PUT: RequestHandler = async ({ locals, params }) => {
	await acceptRequest(locals.db, me(locals).id, params.id);
	return ok();
};

/** Decline, cancel or unfriend. */
export const DELETE: RequestHandler = async ({ locals, params }) => {
	await removeFriendship(locals.db, me(locals).id, params.id);
	return ok();
};
