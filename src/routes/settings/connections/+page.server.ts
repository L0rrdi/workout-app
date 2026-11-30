import { me } from '#lib/server/http.ts';
import { listGrants, revokeGrant } from '#lib/server/oauth.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({ grants: await listGrants(locals.db, me(locals).id) });

export const actions: Actions = {
	revoke: async ({ locals, request }) => {
		const id = String((await request.formData()).get('id') ?? '');
		await revokeGrant(locals.db, me(locals).id, id);
	}
};
