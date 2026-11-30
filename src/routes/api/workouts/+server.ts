// src/routes/api/workouts/+server.ts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from '@sveltejs/kit';
import { getUser } from '#lib/auth.ts';
import { validateWorkout } from '#lib/validate.ts';

// GET /api/workouts — load all workouts for the logged-in user
export const GET: RequestHandler = async ({ request, platform }) => {
	const db = platform?.env.DB;
	if (!db) return json({ error: 'Database not available' }, { status: 500 });

	const user = await getUser(request, db);
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	const [workouts, exercises] = await Promise.all([
		db.prepare('SELECT * FROM workouts WHERE user_id = ? ORDER BY date DESC').bind(user.id).all(),
		db
			.prepare(
				'SELECT e.* FROM exercises e JOIN workouts w ON w.id = e.workout_id WHERE w.user_id = ?'
			)
			.bind(user.id)
			.all()
	]);

	const exercisesByWorkout = new Map<string, unknown[]>();
	for (const e of exercises.results as Record<string, unknown>[]) {
		const wid = e.workout_id as string;
		if (!exercisesByWorkout.has(wid)) exercisesByWorkout.set(wid, []);
		exercisesByWorkout.get(wid)!.push(e);
	}

	const result = (workouts.results as Record<string, unknown>[]).map((w) => ({
		...w,
		exercises: exercisesByWorkout.get(w.id as string) ?? []
	}));

	return json(result);
};

// POST /api/workouts — save a new workout for the logged-in user
export const POST: RequestHandler = async ({ request, platform }) => {
	const db = platform?.env.DB;
	if (!db) return json({ error: 'Database not available' }, { status: 500 });

	const user = await getUser(request, db);
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	const body = await request.json();

	const invalid = validateWorkout(body);
	if (invalid) return json({ error: invalid }, { status: 400 });

	const { id, title, date, notes, tag, duration_minutes, visibility, exercises } = body;
	// Use the client's id if provided (it now sends a UUID), else generate one.
	const workoutId = id || crypto.randomUUID();

	await db
		.prepare(
			"INSERT INTO workouts (id, title, date, notes, tag, duration_minutes, visibility, user_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))"
		)
		.bind(
			workoutId,
			title,
			date,
			notes ?? null,
			tag ?? null,
			duration_minutes ?? null,
			visibility ?? 'private',
			user.id
		)
		.run();

	for (const exercise of exercises) {
		// raw is NOT NULL in the schema — rebuild it if the client didn't send one
		const raw =
			exercise.raw ||
			`${exercise.name} ${exercise.sets}x${exercise.reps}${exercise.weight != null ? ' ' + exercise.weight + (exercise.unit ?? '') : ''}`;
		await db
			.prepare(
				'INSERT INTO exercises (id, workout_id, name, sets, reps, weight, unit, raw, set_data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
			)
			.bind(
				crypto.randomUUID(),
				workoutId,
				exercise.name,
				exercise.sets,
				exercise.reps,
				exercise.weight ?? null,
				exercise.unit ?? null,
				raw,
				exercise.set_data ?? null
			)
			.run();
	}

	return json({ success: true, id: workoutId });
};

// DELETE /api/workouts — delete all workouts for the logged-in user
export const DELETE: RequestHandler = async ({ request, platform }) => {
	const db = platform?.env.DB;
	if (!db) return json({ error: 'Database not available' }, { status: 500 });

	const user = await getUser(request, db);
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	await db
		.prepare(
			'DELETE FROM exercises WHERE workout_id IN (SELECT id FROM workouts WHERE user_id = ?)'
		)
		.bind(user.id)
		.run();
	await db.prepare('DELETE FROM workouts WHERE user_id = ?').bind(user.id).run();

	return json({ success: true });
};
