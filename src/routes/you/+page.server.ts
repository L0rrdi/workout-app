import { addDays, today as todayIn, weekStart, weekStreak } from '#lib/domain/dates.ts';
import { first } from '#lib/server/db.ts';
import { me } from '#lib/server/http.ts';
import { activityByDate, totals } from '#lib/server/repo/stats.ts';
import { friendIds } from '#lib/server/repo/social.ts';
import { listWorkouts } from '#lib/server/repo/workouts.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const user = me(locals);
	const today = todayIn(locals.tz);
	const [all, activity, recent, friends, profile] = await Promise.all([
		totals(locals.db, user.id),
		activityByDate(locals.db, user.id, addDays(weekStart(today), -7 * 52)),
		listWorkouts(locals.db, user.id, { limit: 5 }),
		friendIds(locals.db, user.id),
		first<{ bio: string | null }>(locals.db, 'SELECT bio FROM users WHERE id = ?', user.id)
	]);
	return {
		totals: all,
		activity,
		recent,
		friendCount: friends.length,
		bio: profile?.bio ?? null,
		streak: weekStreak(
			activity.map((a) => a.date),
			today
		)
	};
};
