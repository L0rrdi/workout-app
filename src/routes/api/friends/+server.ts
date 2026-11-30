import { z } from 'zod';
import { parse, readJson } from '#lib/server/db.ts';
import { me, ok } from '#lib/server/http.ts';
import { friendsOverview, sendRequest } from '#lib/server/repo/social.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => ok(await friendsOverview(locals.db, me(locals).id));

export const POST: RequestHandler = async ({ locals, request }) => {
	const { user_id } = parse(z.object({ user_id: z.string().min(1) }), await readJson(request));
	return ok({ status: await sendRequest(locals.db, me(locals).id, user_id) });
};
