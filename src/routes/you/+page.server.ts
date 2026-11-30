import { addDays, monthStart, today as todayIn, weekStart, weekStreak } from '#lib/domain/dates.ts';
import { me } from '#lib/server/http.ts';
import { activityByDate, bodyWeights, setsByMuscle, topLifts, totals, weekly } from '#lib/server/repo/stats.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const user = me(locals);
	const today = todayIn(locals.tz);
	const db = locals.db;
	const [weeks, activity, muscles, lifts, bw, all, month, week] = await Promise.all([
		weekly(db, user.id, today, 26),
		activityByDate(db, user.id, addDays(weekStart(today), -7 * 52)),
		setsByMuscle(db, user.id, addDays(today, -29)),
		topLifts(db, user.id, addDays(today, -90), 8),
		bodyWeights(db, user.id),
		totals(db, user.id),
		totals(db, user.id, monthStart(today)),
		totals(db, user.id, weekStart(today))
	]);
	return {
		weeks,
		activity,
		muscles,
		lifts,
		bodyWeights: bw,
		totals: { all, month, week },
		streak: weekStreak(
			activity.map((a) => a.date),
			today
		)
	};
};
