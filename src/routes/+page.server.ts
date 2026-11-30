import { me } from '#lib/server/http.ts';
import { feed, friendIds } from '#lib/server/repo/social.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const user = me(locals);
	const [items, friends] = await Promise.all([feed(locals.db, user.id, { limit: 30 }), friendIds(locals.db, user.id)]);
	return { items, friendCount: friends.length };
};
