import { error } from '@sveltejs/kit';
import type { SessionUser, SetRow, WorkoutFull, WorkoutSummary } from '#lib/domain/types.ts';
import type { WorkoutInput } from '#lib/domain/schemas.ts';
import { prsFor, type PrKind } from '#lib/domain/stats.ts';
import { type DB, all, batch, first, marks, run, stmt, uuid } from '../db.ts';
import { resolveExerciseIds } from './exercises.ts';
import { areFriends } from './social.ts';

const SEP = '\u001f';

/** Columns for WorkoutSummary; expects the workouts table aliased as `w`. */
export const SUMMARY_COLS = `w.id, w.user_id, w.title, w.kind, w.tag, w.date, w.duration_s, w.distance_m, w.visibility, w.notes, w.created_at,
	(SELECT COUNT(*) FROM workout_exercises we WHERE we.workout_id = w.id) AS exercise_count,
	(SELECT COUNT(*) FROM workout_exercises we JOIN sets s ON s.workout_exercise_id = we.id
	   WHERE we.workout_id = w.id AND s.kind != 'warmup') AS set_count,
	(SELECT coalesce(SUM(s.reps * s.weight_kg), 0) FROM workout_exercises we JOIN sets s ON s.workout_exercise_id = we.id
	   WHERE we.workout_id = w.id AND s.kind != 'warmup') AS volume_kg,
	(SELECT group_concat(x.name, '${SEP}' ORDER BY we.position) FROM workout_exercises we JOIN exercises x ON x.id = we.exercise_id
	   WHERE we.workout_id = w.id) AS names`;

export type SummaryRow = Omit<WorkoutSummary, 'exercise_names'> & { names: string | null; created_at: string };

export function toSummary<T extends SummaryRow>(r: T): Omit<T, 'names'> & { exercise_names: string[] } {
	const { names, ...rest } = r;
	return { ...rest, exercise_names: names ? names.split(SEP) : [] };
}

export async function listWorkouts(
	db: DB,
	userId: string,
	opts: { limit?: number; offset?: number; q?: string; from?: string; to?: string } = {}
): Promise<WorkoutSummary[]> {
	const where = ['w.user_id = ?'];
	const params: unknown[] = [userId];
	if (opts.q) {
		const like = `%${opts.q.replace(/[%_\\]/g, (c) => '\\' + c)}%`;
		where.push(`(w.title LIKE ? ESCAPE '\\' OR w.notes LIKE ? ESCAPE '\\' OR EXISTS (
			SELECT 1 FROM workout_exercises we JOIN exercises x ON x.id = we.exercise_id
			WHERE we.workout_id = w.id AND x.name LIKE ? ESCAPE '\\'))`);
		params.push(like, like, like);
	}
	if (opts.from) {
		where.push('w.date >= ?');
		params.push(opts.from);
	}
	if (opts.to) {
		where.push('w.date <= ?');
		params.push(opts.to);
	}
	const rows = await all<SummaryRow>(
		db,
		`SELECT ${SUMMARY_COLS} FROM workouts w WHERE ${where.join(' AND ')}
		 ORDER BY w.date DESC, w.created_at DESC LIMIT ? OFFSET ?`,
		...params,
		opts.limit ?? 50,
		opts.offset ?? 0
	);
	return rows.map(toSummary);
}

export async function getWorkout(db: DB, id: string): Promise<WorkoutFull | null> {
	const w = await first<Omit<WorkoutFull, 'exercises'>>(db, 'SELECT * FROM workouts WHERE id = ?', id);
	if (!w) return null;
	const rows = await all<{
		we_id: string;
		exercise_id: string;
		name: string;
		muscle_group: string | null;
		equipment: string | null;
		we_notes: string | null;
		id: string | null;
		reps: number | null;
		weight_kg: number | null;
		kind: SetRow['kind'];
		rpe: number | null;
		side: SetRow['side'];
	}>(
		db,
		`SELECT we.id AS we_id, we.exercise_id, x.name, x.muscle_group, x.equipment, we.notes AS we_notes,
			s.id, s.reps, s.weight_kg, s.kind, s.rpe, s.side
		 FROM workout_exercises we
		 JOIN exercises x ON x.id = we.exercise_id
		 LEFT JOIN sets s ON s.workout_exercise_id = we.id
		 WHERE we.workout_id = ?
		 ORDER BY we.position, s.position`,
		id
	);
	const exercises: WorkoutFull['exercises'] = [];
	const byId = new Map<string, WorkoutFull['exercises'][number]>();
	for (const r of rows) {
		let e = byId.get(r.we_id);
		if (!e) {
			e = { id: r.we_id, exercise_id: r.exercise_id, name: r.name, muscle_group: r.muscle_group, equipment: r.equipment, notes: r.we_notes, sets: [] };
			byId.set(r.we_id, e);
			exercises.push(e);
		}
		if (r.id) e.sets.push({ id: r.id, reps: r.reps, weight_kg: r.weight_kg, kind: r.kind, rpe: r.rpe, side: r.side });
	}
	return { ...w, exercises };
}

/** Can `viewer` see this workout? Owner, admin, or a friend when shared with friends. */
export async function canView(db: DB, viewer: SessionUser, w: { user_id: string; visibility: string }): Promise<boolean> {
	if (w.user_id === viewer.id || viewer.role === 'admin') return true;
	return w.visibility === 'friends' && (await areFriends(db, viewer.id, w.user_id));
}

/** Fetch a workout the viewer may see, or throw 404. */
export async function getVisibleWorkout(db: DB, viewer: SessionUser, id: string): Promise<WorkoutFull> {
	const w = await getWorkout(db, id);
	if (!w || !(await canView(db, viewer, w))) error(404, 'Workout not found');
	return w;
}

/** Create (no id) or replace (id) a workout and all its exercises/sets atomically. */
export async function saveWorkout(
	db: DB,
	userId: string,
	input: WorkoutInput,
	opts: { id?: string; source?: string } = {}
): Promise<string> {
	if (opts.id) {
		const owns = await first(db, 'SELECT 1 FROM workouts WHERE id = ? AND user_id = ?', opts.id, userId);
		if (!owns) error(404, 'Workout not found');
	}
	const exerciseIds = await resolveExerciseIds(db, userId, input.exercises);
	const id = opts.id ?? uuid();
	const stmts: D1PreparedStatement[] = [];
	const cols = [input.title, input.kind, input.tag, input.date, input.started_at, input.duration_s, input.distance_m, input.notes, input.visibility];
	if (opts.id) {
		stmts.push(
			stmt(
				db,
				`UPDATE workouts SET title = ?, kind = ?, tag = ?, date = ?, started_at = ?, duration_s = ?, distance_m = ?,
				   notes = ?, visibility = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?`,
				...cols,
				id,
				userId
			),
			stmt(db, 'DELETE FROM sets WHERE workout_exercise_id IN (SELECT id FROM workout_exercises WHERE workout_id = ?)', id),
			stmt(db, 'DELETE FROM workout_exercises WHERE workout_id = ?', id)
		);
	} else {
		stmts.push(
			stmt(
				db,
				`INSERT INTO workouts (id, user_id, title, kind, tag, date, started_at, duration_s, distance_m, notes, visibility, source)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
				id,
				userId,
				...cols,
				opts.source ?? 'manual'
			)
		);
	}
	input.exercises.forEach((e, i) => {
		const weId = uuid();
		stmts.push(stmt(db, 'INSERT INTO workout_exercises (id, workout_id, exercise_id, position, notes) VALUES (?, ?, ?, ?, ?)', weId, id, exerciseIds[i], i, e.notes));
		e.sets.forEach((s, j) => {
			stmts.push(
				stmt(
					db,
					'INSERT INTO sets (id, workout_exercise_id, position, reps, weight_kg, kind, rpe, side) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
					uuid(),
					weId,
					j,
					s.reps,
					s.weight_kg,
					s.kind,
					s.rpe,
					s.side
				)
			);
		});
	});
	await batch(db, stmts);
	return id;
}

export async function deleteWorkout(db: DB, userId: string, id: string): Promise<void> {
	const owns = await first(db, 'SELECT 1 FROM workouts WHERE id = ? AND user_id = ?', id, userId);
	if (!owns) error(404, 'Workout not found');
	await batch(db, [
		stmt(db, 'DELETE FROM sets WHERE workout_exercise_id IN (SELECT id FROM workout_exercises WHERE workout_id = ?)', id),
		stmt(db, 'DELETE FROM workout_exercises WHERE workout_id = ?', id),
		stmt(db, 'DELETE FROM workouts WHERE id = ?', id)
	]);
}

export async function setVisibility(db: DB, userId: string, id: string, visibility: 'private' | 'friends'): Promise<void> {
	const n = await run(db, "UPDATE workouts SET visibility = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?", visibility, id, userId);
	if (!n) error(404, 'Workout not found');
}

/**
 * PRs set in a workout: per workout-exercise id, which records it beat compared
 * to everything the owner logged for that exercise before this workout.
 */
export async function workoutPrs(db: DB, w: WorkoutFull): Promise<Record<string, PrKind[]>> {
	const ids = [...new Set(w.exercises.map((e) => e.exercise_id))];
	if (!ids.length) return {};
	const hist = await all<{ exercise_id: string; reps: number | null; weight_kg: number | null; kind: string }>(
		db,
		`SELECT we.exercise_id, s.reps, s.weight_kg, s.kind
		 FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id JOIN sets s ON s.workout_exercise_id = we.id
		 WHERE w.user_id = ? AND we.exercise_id IN (${marks(ids.length)})
		   AND (w.date < ? OR (w.date = ? AND w.created_at < ?))`,
		w.user_id,
		...ids,
		w.date,
		w.date,
		w.created_at
	);
	const byEx = new Map<string, typeof hist>();
	for (const h of hist) (byEx.get(h.exercise_id) ?? byEx.set(h.exercise_id, []).get(h.exercise_id)!).push(h);
	const out: Record<string, PrKind[]> = {};
	for (const e of w.exercises) {
		const prs = prsFor(e.sets, byEx.get(e.exercise_id) ?? []);
		if (prs.length) out[e.id] = prs;
	}
	return out;
}

/** Distinct tags the user has used (for the tag picker). */
export async function listTags(db: DB, userId: string): Promise<string[]> {
	const rows = await all<{ tag: string }>(db, 'SELECT DISTINCT tag FROM workouts WHERE user_id = ? AND tag IS NOT NULL ORDER BY tag', userId);
	return rows.map((r) => r.tag);
}
