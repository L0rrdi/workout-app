import { me } from '#lib/server/http.ts';
import { markNotificationsSeen, notifications } from '#lib/server/repo/social.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const user = me(locals);
	const items = await notifications(locals.db, user.id, 60);
	// Opening the list marks everything read; `unread` above still reflects the state before.
	await markNotificationsSeen(locals.db, user.id);
	return { items };
};
