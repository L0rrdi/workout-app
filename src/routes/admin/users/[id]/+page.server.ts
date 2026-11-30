import { adminUser } from '#lib/server/repo/users.ts';
import { totals } from '#lib/server/repo/stats.ts';
import { listWorkouts } from '#lib/server/repo/workouts.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const [info, workouts, t] = await Promise.all([adminUser(locals.db, params.id), listWorkouts(locals.db, params.id, { limit: 100 }), totals(locals.db, params.id)]);
	return { target: info.user, activeSessions: info.activeSessions, workouts, totals: t };
};
