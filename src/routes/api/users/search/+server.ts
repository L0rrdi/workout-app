import { me, ok } from '#lib/server/http.ts';
import { searchUsers } from '#lib/server/repo/social.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) =>
	ok(await searchUsers(locals.db, me(locals).id, (url.searchParams.get('q') ?? '').slice(0, 100)));
