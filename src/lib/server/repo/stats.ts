import { addDays, weekStart } from '#lib/domain/dates.ts';
import { type DB, all, first, run, uuid } from '../db.ts';
import { E1RM_SQL } from './exercises.ts';

export interface Totals {
	workouts: number;
	duration_s: number;
	volume_kg: number;
	sets: number;
	first_date: string | null;
}

export async function totals(db: DB, userId: string, from?: string): Promise<Totals> {
	const r = await first<Totals>(
		db,
		`SELECT COUNT(*) AS workouts, coalesce(SUM(duration_s), 0) AS duration_s, MIN(date) AS first_date,
			coalesce((SELECT SUM(s.reps * s.weight_kg) FROM sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id
				JOIN workouts w2 ON w2.id = we.workout_id WHERE w2.user_id = ?1 AND s.kind != 'warmup' AND (?2 IS NULL OR w2.date >= ?2)), 0) AS volume_kg,
			coalesce((SELECT COUNT(*) FROM sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id
				JOIN workouts w2 ON w2.id = we.workout_id WHERE w2.user_id = ?1 AND s.kind != 'warmup' AND (?2 IS NULL OR w2.date >= ?2)), 0) AS sets
		 FROM workouts WHERE user_id = ?1 AND (?2 IS NULL OR date >= ?2)`,
		userId,
		from ?? null
	);
	return r ?? { workouts: 0, duration_s: 0, volume_kg: 0, sets: 0, first_date: null };
}

/** Workouts per date (for the heatmap), from a date on. */
export async function activityByDate(db: DB, userId: string, from: string): Promise<{ date: string; count: number; kinds: string }[]> {
	return all(
		db,
		`SELECT date, COUNT(*) AS count, group_concat(DISTINCT kind) AS kinds FROM workouts
		 WHERE user_id = ? AND date >= ? GROUP BY date ORDER BY date`,
		userId,
		from
	);
}

export interface WeekPoint {
	week: string;
	workouts: number;
	volume_kg: number;
	sets: number;
	duration_s: number;
}

/** Last `n` ISO weeks (Mon-start) ending with the week of `today`, zero-filled. */
export async function weekly(db: DB, userId: string, today: string, n = 12): Promise<WeekPoint[]> {
	const last = weekStart(today);
	const first = addDays(last, -7 * (n - 1));
	const rows = await all<{ date: string; volume_kg: number; sets: number; duration_s: number | null }>(
		db,
		`SELECT w.date, w.duration_s,
			coalesce((SELECT SUM(s.reps * s.weight_kg) FROM workout_exercises we JOIN sets s ON s.workout_exercise_id = we.id
				WHERE we.workout_id = w.id AND s.kind != 'warmup'), 0) AS volume_kg,
			(SELECT COUNT(*) FROM workout_exercises we JOIN sets s ON s.workout_exercise_id = we.id
				WHERE we.workout_id = w.id AND s.kind != 'warmup') AS sets
		 FROM workouts w WHERE w.user_id = ? AND w.date >= ?`,
		userId,
		first
	);
	const weeks = new Map<string, WeekPoint>();
	for (let i = 0; i < n; i++) {
		const wk = addDays(first, 7 * i);
		weeks.set(wk, { week: wk, workouts: 0, volume_kg: 0, sets: 0, duration_s: 0 });
	}
	for (const r of rows) {
		const p = weeks.get(weekStart(r.date));
		if (!p) continue;
		p.workouts++;
		p.volume_kg += r.volume_kg;
		p.sets += r.sets;
		p.duration_s += r.duration_s ?? 0;
	}
	return [...weeks.values()];
}

/** Working sets per muscle group since a date (exercises without a group → "unassigned"). */
export async function setsByMuscle(db: DB, userId: string, from: string): Promise<{ muscle_group: string; sets: number }[]> {
	return all(
		db,
		`SELECT coalesce(x.muscle_group, 'unassigned') AS muscle_group, COUNT(*) AS sets
		 FROM sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id
		 JOIN workouts w ON w.id = we.workout_id JOIN exercises x ON x.id = we.exercise_id
		 WHERE w.user_id = ? AND w.date >= ? AND s.kind != 'warmup'
		 GROUP BY 1 ORDER BY sets DESC`,
		userId,
		from
	);
}

/** Best e1RM per session for one exercise, oldest first (progress chart). */
export async function e1rmSeries(db: DB, userId: string, exerciseId: string): Promise<{ date: string; workout_id: string; e1rm: number | null; max_weight: number | null; volume: number; top_reps: number | null }[]> {
	return all(
		db,
		`SELECT w.date, w.id AS workout_id, MAX(${E1RM_SQL}) AS e1rm,
			MAX(CASE WHEN s.kind != 'warmup' AND s.reps > 0 THEN s.weight_kg END) AS max_weight,
			coalesce(SUM(CASE WHEN s.kind != 'warmup' THEN s.reps * s.weight_kg END), 0) AS volume,
			MAX(CASE WHEN s.kind != 'warmup' THEN s.reps END) AS top_reps
		 FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id JOIN sets s ON s.workout_exercise_id = we.id
		 WHERE w.user_id = ? AND we.exercise_id = ?
		 GROUP BY w.id ORDER BY w.date, w.created_at`,
		userId,
		exerciseId
	);
}

/** Exercises with the most sessions in a window, with their latest/first e1RM for trend arrows. */
export async function topLifts(db: DB, userId: string, from: string, limit = 6) {
	return all<{ exercise_id: string; name: string; sessions: number; best_e1rm: number | null }>(
		db,
		`SELECT x.id AS exercise_id, x.name, COUNT(DISTINCT w.id) AS sessions, MAX(${E1RM_SQL}) AS best_e1rm
		 FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id JOIN exercises x ON x.id = we.exercise_id
		 JOIN sets s ON s.workout_exercise_id = we.id
		 WHERE w.user_id = ? AND w.date >= ?
		 GROUP BY x.id ORDER BY sessions DESC, x.name LIMIT ?`,
		userId,
		from,
		limit
	);
}

// ── body weight ──────────────────────────────────────────────────────────────

export async function bodyWeights(db: DB, userId: string): Promise<{ id: string; date: string; weight_kg: number }[]> {
	return all(db, 'SELECT id, date, weight_kg FROM body_weights WHERE user_id = ? ORDER BY date', userId);
}

export async function upsertBodyWeight(db: DB, userId: string, date: string, weightKg: number): Promise<void> {
	await run(
		db,
		`INSERT INTO body_weights (id, user_id, date, weight_kg) VALUES (?, ?, ?, ?)
		 ON CONFLICT(user_id, date) DO UPDATE SET weight_kg = excluded.weight_kg`,
		uuid(),
		userId,
		date,
		weightKg
	);
}

export async function deleteBodyWeight(db: DB, userId: string, id: string): Promise<void> {
	await run(db, 'DELETE FROM body_weights WHERE id = ? AND user_id = ?', id, userId);
}
