import { env } from 'cloudflare:workers';
import { error, redirect } from '@sveltejs/kit';
import { randomToken, safeNext } from '#lib/server/auth.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url, cookies }) => {
	if (!env.GOOGLE_CLIENT_ID) error(500, 'GOOGLE_CLIENT_ID not set');
	const state = randomToken(24);
	const opts = { path: '/', httpOnly: true, secure: true, sameSite: 'lax' as const, maxAge: 600 };
	cookies.set('oauth_state', state, opts);
	cookies.set('oauth_next', safeNext(url.searchParams.get('next')), opts);
	const params = new URLSearchParams({
		client_id: env.GOOGLE_CLIENT_ID,
		redirect_uri: `${url.origin}/auth/google/callback`,
		response_type: 'code',
		scope: 'openid email profile',
		prompt: 'select_account',
		state
	});
	redirect(302, `https://accounts.google.com/o/oauth2/v2/auth?${params}`, { external: true });
};
