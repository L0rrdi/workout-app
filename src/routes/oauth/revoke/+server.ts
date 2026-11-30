import { CORS, revokeToken } from '#lib/server/oauth.ts';
import type { RequestHandler } from './$types';

// RFC 7009: always 200, even for unknown tokens.
export const POST: RequestHandler = async ({ request, locals }) => {
	const form = new URLSearchParams(await request.text());
	const token = form.get('token');
	if (token) await revokeToken(locals.db, token);
	return new Response(null, { status: 200, headers: CORS });
};

export const OPTIONS: RequestHandler = () => new Response(null, { status: 204, headers: CORS });
