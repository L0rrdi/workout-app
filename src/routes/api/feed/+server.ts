// src/routes/api/feed/+server.ts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from '@sveltejs/kit';
import { getUser } from '#lib/auth.ts';

// GET /api/feed — public workouts from you + your friends, newest first
export const GET: RequestHandler = async ({ request, platform }) => {
	const db = platform?.env.DB;
	if (!db) return json({ error: 'Database not available' }, { status: 500 });

	const user = await getUser(request, db);
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	// Accepted friends' ids
	const rels = await db
		.prepare(
			`
    SELECT requester_id, addressee_id FROM friendships
    WHERE (requester_id = ?1 OR addressee_id = ?1) AND status = 'accepted'
  `
		)
		.bind(user.id)
		.all<{ requester_id: string; addressee_id: string }>();

	const memberIds = [user.id];
	for (const r of rels.results) {
		memberIds.push(r.requester_id === user.id ? r.addressee_id : r.requester_id);
	}

	const placeholders = memberIds.map(() => '?').join(',');

	const workouts = await db
		.prepare(
			`
    SELECT w.id, w.title, w.date, w.tag, w.duration_minutes, w.user_id, w.created_at,
           u.name AS user_name, u.picture AS user_picture
    FROM workouts w
    JOIN users u ON u.id = w.user_id
    WHERE w.user_id IN (${placeholders}) AND w.visibility = 'public'
    ORDER BY w.date DESC, w.created_at DESC
    LIMIT 30
  `
		)
		.bind(...memberIds)
		.all<Record<string, unknown>>();

	if (workouts.results.length === 0) return json([]);

	const workoutIds = workouts.results.map((w) => w.id as string);
	const exPlaceholders = workoutIds.map(() => '?').join(',');
	const exercises = await db
		.prepare(
			`
    SELECT workout_id, name, sets, reps, weight, unit
    FROM exercises WHERE workout_id IN (${exPlaceholders})
  `
		)
		.bind(...workoutIds)
		.all<Record<string, unknown>>();

	const exByWorkout = new Map<string, unknown[]>();
	for (const e of exercises.results) {
		const wid = e.workout_id as string;
		if (!exByWorkout.has(wid)) exByWorkout.set(wid, []);
		exByWorkout.get(wid)!.push(e);
	}

	return json(
		workouts.results.map((w) => ({
			...w,
			is_me: w.user_id === user.id,
			exercises: exByWorkout.get(w.id as string) ?? []
		}))
	);
};
