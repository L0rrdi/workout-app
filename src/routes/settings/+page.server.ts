import { first } from '#lib/server/db.ts';
import { me } from '#lib/server/http.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = me(locals);
	const row = await first<{ bio: string | null }>(locals.db, 'SELECT bio FROM users WHERE id = ?', user.id);
	return { bio: row?.bio ?? null, origin: url.origin };
};
