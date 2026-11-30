// src/routes/api/workouts/bulk/+server.ts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from '@sveltejs/kit';
import { getUser } from '#lib/auth.ts';
import { validateWorkout } from '#lib/validate.ts';

// POST /api/workouts/bulk — insert multiple workouts at once
export const POST: RequestHandler = async ({ request, platform }) => {
	const db = platform?.env.DB;
	if (!db) return json({ error: 'Database not available' }, { status: 500 });

	const user = await getUser(request, db);
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	const workouts = await request.json();

	if (!Array.isArray(workouts) || workouts.length > 500) {
		return json({ error: 'Too many workouts (max 500)' }, { status: 400 });
	}

	// Validate everything up front so a bad row doesn't leave a half-done import
	for (let i = 0; i < workouts.length; i++) {
		const invalid = validateWorkout(workouts[i]);
		if (invalid) return json({ error: `workout ${i + 1}: ${invalid}` }, { status: 400 });
	}

	for (const workout of workouts) {
		const wid = workout.id || crypto.randomUUID();
		await db
			.prepare(
				"INSERT INTO workouts (id, title, date, tag, user_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))"
			)
			.bind(wid, workout.title, workout.date, workout.tag ?? null, user.id)
			.run();

		for (const e of workout.exercises) {
			const raw =
				e.raw ||
				`${e.name} ${e.sets}x${e.reps}${e.weight != null ? ' ' + e.weight + (e.unit ?? '') : ''}`;
			await db
				.prepare(
					'INSERT INTO exercises (id, workout_id, name, sets, reps, weight, unit, raw, set_data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
				)
				.bind(
					crypto.randomUUID(),
					wid,
					e.name,
					e.sets,
					e.reps,
					e.weight ?? null,
					e.unit ?? null,
					raw,
					e.set_data ?? null
				)
				.run();
		}
	}

	return json({ success: true, count: workouts.length });
};
