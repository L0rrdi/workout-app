import { env } from 'cloudflare:workers';
import { redirect } from '@sveltejs/kit';
import { createSession, safeNext, setSessionCookie, upsertGoogleUser, type GoogleProfile } from '#lib/server/auth.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, cookies, locals }) => {
	const state = url.searchParams.get('state');
	const stored = cookies.get('oauth_state');
	const next = safeNext(cookies.get('oauth_next'));
	cookies.delete('oauth_state', { path: '/' });
	cookies.delete('oauth_next', { path: '/' });
	const code = url.searchParams.get('code');
	if (!state || !stored || state !== stored || !code) redirect(303, '/login?error=1');

	const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
		method: 'POST',
		headers: { 'content-type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			code,
			client_id: env.GOOGLE_CLIENT_ID,
			client_secret: env.GOOGLE_CLIENT_SECRET,
			redirect_uri: `${url.origin}/auth/google/callback`,
			grant_type: 'authorization_code'
		}),
		signal: AbortSignal.timeout(10_000)
	});
	if (!tokenRes.ok) redirect(303, '/login?error=1');
	const { access_token } = (await tokenRes.json()) as { access_token: string };

	const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
		headers: { authorization: `Bearer ${access_token}` },
		signal: AbortSignal.timeout(10_000)
	});
	if (!profileRes.ok) redirect(303, '/login?error=1');
	const profile = (await profileRes.json()) as GoogleProfile & { verified_email?: boolean };
	if (!profile.id || !profile.email) redirect(303, '/login?error=1');

	const userId = await upsertGoogleUser(locals.db, profile, env.ADMIN_EMAIL);
	setSessionCookie(cookies, await createSession(locals.db, userId));
	redirect(303, next);
};
