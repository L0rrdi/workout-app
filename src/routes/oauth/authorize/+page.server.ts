import { redirect } from '@sveltejs/kit';
import { issueCode, parseAuthorize } from '#lib/server/oauth.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(url.pathname + url.search)}`);
	const req = await parseAuthorize(locals.db, url.searchParams);
	return { clientName: req.client.name, redirectHost: new URL(req.redirect_uri).host };
};

function back(redirectUri: string, params: Record<string, string | null>): string {
	const u = new URL(redirectUri);
	for (const [k, v] of Object.entries(params)) if (v != null) u.searchParams.set(k, v);
	return u.toString();
}

export const actions: Actions = {
	approve: async ({ locals, url }) => {
		if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(url.pathname + url.search)}`);
		const req = await parseAuthorize(locals.db, url.searchParams);
		const code = await issueCode(locals.db, locals.user, req);
		redirect(303, back(req.redirect_uri, { code, state: req.state, iss: url.origin }), { external: true });
	},
	deny: async ({ locals, url }) => {
		const req = await parseAuthorize(locals.db, url.searchParams);
		redirect(303, back(req.redirect_uri, { error: 'access_denied', state: req.state }), { external: true });
	}
};
