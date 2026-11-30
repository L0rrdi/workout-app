import { error, redirect } from '@sveltejs/kit';
import { addDays, today as todayIn, weekStart, weekStreak } from '#lib/domain/dates.ts';
import { me } from '#lib/server/http.ts';
import { activityByDate, totals } from '#lib/server/repo/stats.ts';
import { publicProfile, relationTo, userWorkouts } from '#lib/server/repo/social.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const viewer = me(locals);
	if (params.id === viewer.id) redirect(303, '/you');
	const profile = await publicProfile(locals.db, params.id);
	if (!profile) error(404, 'User not found');
	const rel = await relationTo(locals.db, viewer.id, params.id);
	const canSee = rel.relation === 'friends' || viewer.role === 'admin';
	const today = todayIn(locals.tz);
	if (!canSee) return { profile, rel, canSee, totals: null, activity: [], items: [], streak: 0 };
	const [t, activity, items] = await Promise.all([
		totals(locals.db, params.id),
		activityByDate(locals.db, params.id, addDays(weekStart(today), -7 * 52)),
		userWorkouts(locals.db, viewer, params.id, 20)
	]);
	return {
		profile,
		rel,
		canSee,
		totals: t,
		activity,
		items,
		streak: weekStreak(
			activity.map((a) => a.date),
			today
		)
	};
};
