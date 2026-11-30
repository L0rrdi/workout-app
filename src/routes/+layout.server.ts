import { today } from '#lib/domain/dates.ts';
import { pendingRequestCount } from '#lib/server/repo/social.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const user = locals.user;
	return {
		user,
		today: today(locals.tz),
		pendingRequests: user ? await pendingRequestCount(locals.db, user.id) : 0
	};
};
