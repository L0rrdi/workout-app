import { handleRpc } from '#lib/server/mcp.ts';
import { CORS, userFromAccessToken } from '#lib/server/oauth.ts';
import type { RequestHandler } from './$types';

function unauthorized(origin: string, description = 'Sign in required') {
	return Response.json(
		{ jsonrpc: '2.0', id: null, error: { code: -32001, message: description } },
		{
			status: 401,
			headers: {
				...CORS,
				'www-authenticate': `Bearer realm="workout", error="invalid_token", error_description="${description}", resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"`
			}
		}
	);
}

export const OPTIONS: RequestHandler = () => new Response(null, { status: 204, headers: CORS });

// Stateless server: no SSE stream to resume.
export const GET: RequestHandler = () => new Response('Method not allowed', { status: 405, headers: { ...CORS, allow: 'POST' } });
export const DELETE: RequestHandler = () => new Response(null, { status: 405, headers: { ...CORS, allow: 'POST' } });

export const POST: RequestHandler = async ({ request, locals, url }) => {
	const auth = request.headers.get('authorization') ?? '';
	const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
	const who = token ? await userFromAccessToken(locals.db, token) : null;
	if (!who) return unauthorized(url.origin, token ? 'Token expired or revoked' : 'Sign in required');

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400, headers: CORS });
	}

	const ctx = { db: locals.db, user: who.user, tz: locals.tz };
	const messages = Array.isArray(body) ? body : [body];
	const replies = (await Promise.all(messages.map((m) => handleRpc(m, ctx)))).filter((r) => r !== null);
	if (replies.length === 0) return new Response(null, { status: 202, headers: CORS });
	return Response.json(Array.isArray(body) ? replies : replies[0], { headers: CORS });
};
