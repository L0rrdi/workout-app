import { CORS, OAuthError, registerClient } from '#lib/server/oauth.ts';
import type { RequestHandler } from './$types';

// RFC 7591 dynamic client registration (public clients only).
export const POST: RequestHandler = async ({ request, locals }) => {
	let body: { client_name?: unknown; redirect_uris?: unknown };
	try {
		body = await request.json();
	} catch {
		return new OAuthError('invalid_client_metadata', 'Body must be JSON').response();
	}
	const uris = Array.isArray(body.redirect_uris) ? body.redirect_uris.filter((u): u is string => typeof u === 'string') : [];
	try {
		const c = await registerClient(locals.db, typeof body.client_name === 'string' ? body.client_name : 'MCP client', uris);
		return Response.json(
			{
				client_id: c.id,
				client_name: c.name,
				redirect_uris: c.redirect_uris,
				grant_types: ['authorization_code', 'refresh_token'],
				response_types: ['code'],
				token_endpoint_auth_method: 'none',
				client_id_issued_at: Math.floor(Date.now() / 1000)
			},
			{ status: 201, headers: CORS }
		);
	} catch (e) {
		if (e instanceof OAuthError) return e.response();
		throw e;
	}
};

export const OPTIONS: RequestHandler = () => new Response(null, { status: 204, headers: CORS });
