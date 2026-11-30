// src/routes/api/workouts/[id]/+server.ts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from '@sveltejs/kit';
import { getUser } from '#lib/auth.ts';
import { validateWorkout } from '#lib/validate.ts';

// GET /api/workouts/:id — fetch a single workout (admin can access any)
export const GET: RequestHandler = async ({ params, request, platform }) => {
	const db = platform?.env.DB;
	if (!db) return json({ error: 'Database not available' }, { status: 500 });

	const user = await getUser(request, db);
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	const { id } = params;
	const isAdmin = user.email === (platform?.env.ADMIN_EMAIL ?? '');

	const workout = isAdmin
		? await db
				.prepare('SELECT * FROM workouts WHERE id = ?')
				.bind(id)
				.first<Record<string, unknown>>()
		: await db
				.prepare('SELECT * FROM workouts WHERE id = ? AND user_id = ?')
				.bind(id, user.id)
				.first<Record<string, unknown>>();

	if (!workout) return json({ error: 'Not found' }, { status: 404 });

	const exercises = await db.prepare('SELECT * FROM exercises WHERE workout_id = ?').bind(id).all();
	return json({ ...workout, exercises: exercises.results });
};

// PUT /api/workouts/:id — update a workout's title, date, and exercises
export const PUT: RequestHandler = async ({ params, request, platform }) => {
	const db = platform?.env.DB;
	if (!db) return json({ error: 'Database not available' }, { status: 500 });

	const user = await getUser(request, db);
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	const { id } = params;

	const owns = await db
		.prepare('SELECT id FROM workouts WHERE id = ? AND user_id = ?')
		.bind(id, user.id)
		.first();
	if (!owns) return json({ error: 'Not found' }, { status: 404 });

	const body = await request.json();

	const invalid = validateWorkout(body);
	if (invalid) return json({ error: invalid }, { status: 400 });

	const { title, date, notes, tag, duration_minutes, visibility, exercises } = body;

	await db
		.prepare(
			"UPDATE workouts SET title = ?, date = ?, notes = ?, tag = ?, duration_minutes = ?, visibility = ?, updated_at = datetime('now') WHERE id = ?"
		)
		.bind(
			title,
			date,
			notes ?? null,
			tag ?? null,
			duration_minutes ?? null,
			visibility ?? 'private',
			id
		)
		.run();
	await db.prepare('DELETE FROM exercises WHERE workout_id = ?').bind(id).run();

	for (const e of exercises) {
		const raw =
			e.raw ||
			`${e.name} ${e.sets}x${e.reps}${e.weight != null ? ' ' + e.weight + (e.unit ?? '') : ''}`;
		await db
			.prepare(
				'INSERT INTO exercises (id, workout_id, name, sets, reps, weight, unit, raw, set_data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
			)
			.bind(
				crypto.randomUUID(),
				id,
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

	return json({ success: true });
};

// DELETE /api/workouts/:id — delete a workout and its exercises
export const DELETE: RequestHandler = async ({ params, request, platform }) => {
	const db = platform?.env.DB;
	if (!db) return json({ error: 'Database not available' }, { status: 500 });

	const user = await getUser(request, db);
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	const { id } = params;

	// Verify ownership before deleting
	const workout = await db
		.prepare('SELECT id FROM workouts WHERE id = ? AND user_id = ?')
		.bind(id, user.id)
		.first<{ id: string }>();
	if (!workout) return json({ error: 'Not found' }, { status: 404 });

	await db.prepare('DELETE FROM exercises WHERE workout_id = ?').bind(id).run();
	await db.prepare('DELETE FROM workouts WHERE id = ?').bind(id).run();

	return json({ success: true });
};
