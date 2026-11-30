import { CORS, OAuthError, exchangeToken } from '#lib/server/oauth.ts';
import type { RequestHandler } from './$types';

async function readForm(request: Request): Promise<URLSearchParams> {
	const type = request.headers.get('content-type') ?? '';
	if (type.includes('application/json')) {
		const j = (await request.json()) as Record<string, string>;
		return new URLSearchParams(j);
	}
	return new URLSearchParams(await request.text());
}

export const POST: RequestHandler = async ({ request, locals }) => {
	try {
		const tokens = await exchangeToken(locals.db, await readForm(request));
		return Response.json(tokens, { headers: { ...CORS, 'cache-control': 'no-store', pragma: 'no-cache' } });
	} catch (e) {
		if (e instanceof OAuthError) return e.response();
		throw e;
	}
};

export const OPTIONS: RequestHandler = () => new Response(null, { status: 204, headers: CORS });
