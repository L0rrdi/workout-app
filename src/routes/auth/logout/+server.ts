import { redirect } from '@sveltejs/kit';
import { SESSION_COOKIE, destroySession } from '#lib/server/auth.ts';
import type { RequestHandler } from './$types';

// POST only: a GET logout can be triggered by any page via <img src>.
export const POST: RequestHandler = async ({ cookies, locals }) => {
	const token = cookies.get(SESSION_COOKIE);
	if (token) await destroySession(locals.db, token);
	cookies.delete(SESSION_COOKIE, { path: '/' });
	redirect(303, '/login');
};
