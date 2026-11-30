import { today } from '#lib/domain/dates.ts';
import { pendingRequestCount, unreadCount } from '#lib/server/repo/social.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, depends }) => {
	depends('app:unread');
	const user = locals.user;
	return {
		user,
		today: today(locals.tz),
		pendingRequests: user ? await pendingRequestCount(locals.db, user.id) : 0,
		unread: user ? await unreadCount(locals.db, user.id) : 0
	};
};
