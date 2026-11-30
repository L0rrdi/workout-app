import { error } from '@sveltejs/kit';
import type { Exercise, ExerciseWithStats, SetRow } from '#lib/domain/types.ts';
import type { ExerciseInput, ExercisePatch } from '#lib/domain/schemas.ts';
import { type DB, all, batch, chunks, first, marks, run, stmt, uuid } from '../db.ts';

type Row = Omit<Exercise, 'unilateral'> & { unilateral: number };
const toExercise = (r: Row): Exercise => ({ ...r, unilateral: !!r.unilateral });

const COLS = 'x.id, x.name, x.muscle_group, x.equipment, x.unilateral, x.notes, x.archived_at';

/** e1RM in SQL, identical to domain/stats e1rm(): Epley, 1–12 reps, warm-ups excluded. */
export const E1RM_SQL = `CASE WHEN s.kind != 'warmup' AND s.weight_kg > 0 AND s.reps BETWEEN 1 AND 12
	THEN CASE WHEN s.reps = 1 THEN s.weight_kg ELSE s.weight_kg * (1 + s.reps / 30.0) END END`;

export async function listExercises(
	db: DB,
	userId: string,
	opts: { includeArchived?: boolean } = {}
): Promise<ExerciseWithStats[]> {
	const rows = await all<Row & { times: number; last_date: string | null; best_e1rm: number | null; max_weight: number | null }>(
		db,
		`SELECT ${COLS},
			COUNT(DISTINCT we.workout_id) AS times,
			MAX(w.date) AS last_date,
			MAX(${E1RM_SQL}) AS best_e1rm,
			MAX(CASE WHEN s.kind != 'warmup' AND s.reps > 0 THEN s.weight_kg END) AS max_weight
		 FROM exercises x
		 LEFT JOIN workout_exercises we ON we.exercise_id = x.id
		 LEFT JOIN workouts w ON w.id = we.workout_id
		 LEFT JOIN sets s ON s.workout_exercise_id = we.id
		 WHERE x.user_id = ? ${opts.includeArchived ? '' : 'AND x.archived_at IS NULL'}
		 GROUP BY x.id
		 ORDER BY x.name COLLATE NOCASE`,
		userId
	);
	return rows.map((r) => ({ ...toExercise(r), times: r.times, last_date: r.last_date, best_e1rm: r.best_e1rm, max_weight: r.max_weight }));
}

export async function getExercise(db: DB, userId: string, id: string): Promise<(Exercise & { aliases: string[] }) | null> {
	const row = await first<Row>(db, `SELECT ${COLS} FROM exercises x WHERE x.id = ? AND x.user_id = ?`, id, userId);
	if (!row) return null;
	const aliases = await all<{ alias: string }>(db, 'SELECT alias FROM exercise_aliases WHERE exercise_id = ? ORDER BY alias', id);
	return { ...toExercise(row), aliases: aliases.map((a) => a.alias) };
}

export async function findExerciseByName(db: DB, userId: string, name: string): Promise<Exercise | null> {
	const n = name.trim();
	const row =
		(await first<Row>(db, `SELECT ${COLS} FROM exercises x WHERE x.user_id = ? AND x.name = ? COLLATE NOCASE`, userId, n)) ??
		(await first<Row>(
			db,
			`SELECT ${COLS} FROM exercise_aliases a JOIN exercises x ON x.id = a.exercise_id
			 WHERE a.user_id = ? AND a.alias = ? COLLATE NOCASE`,
			userId,
			n
		));
	return row ? toExercise(row) : null;
}

/**
 * Map exercise references ({exercise_id} or {name}) to catalog ids, creating
 * catalog entries for unknown names. Ids that don't belong to the user → 400.
 */
export async function resolveExerciseIds(
	db: DB,
	userId: string,
	refs: { exercise_id?: string; name?: string }[]
): Promise<string[]> {
	const givenIds = [...new Set(refs.map((r) => r.exercise_id).filter((x): x is string => !!x))];
	const owned = new Set<string>();
	for (const c of chunks(givenIds)) {
		const rows = await all<{ id: string }>(db, `SELECT id FROM exercises WHERE user_id = ? AND id IN (${marks(c.length)})`, userId, ...c);
		rows.forEach((r) => owned.add(r.id));
	}
	const byName = new Map<string, string>();
	const out: string[] = [];
	for (const r of refs) {
		if (r.exercise_id) {
			if (!owned.has(r.exercise_id)) error(400, `Unknown exercise id ${r.exercise_id}`);
			out.push(r.exercise_id);
			continue;
		}
		const name = r.name!.trim().replace(/\s+/g, ' ');
		const key = name.toLowerCase();
		let id = byName.get(key);
		if (!id) {
			id = (await findExerciseByName(db, userId, name))?.id;
			if (!id) {
				id = uuid();
				await run(db, 'INSERT INTO exercises (id, user_id, name) VALUES (?, ?, ?)', id, userId, name);
			}
			byName.set(key, id);
		}
		out.push(id);
	}
	return out;
}

export async function createExercise(db: DB, userId: string, input: ExerciseInput): Promise<string> {
	if (await findExerciseByName(db, userId, input.name)) error(409, `An exercise called "${input.name}" already exists`);
	const id = uuid();
	await run(
		db,
		'INSERT INTO exercises (id, user_id, name, muscle_group, equipment, unilateral, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
		id,
		userId,
		input.name,
		input.muscle_group,
		input.equipment,
		input.unilateral ? 1 : 0,
		input.notes
	);
	return id;
}

export async function updateExercise(db: DB, userId: string, id: string, patch: ExercisePatch): Promise<void> {
	const ex = await getExercise(db, userId, id);
	if (!ex) error(404, 'Exercise not found');
	if (patch.name && patch.name.toLowerCase() !== ex.name.toLowerCase()) {
		const clash = await findExerciseByName(db, userId, patch.name);
		if (clash && clash.id !== id) error(409, `"${patch.name}" already exists — merge the exercises instead`);
	}
	const sets: string[] = [];
	const vals: unknown[] = [];
	const put = (col: string, v: unknown) => {
		sets.push(`${col} = ?`);
		vals.push(v);
	};
	if (patch.name !== undefined) put('name', patch.name);
	if (patch.muscle_group !== undefined) put('muscle_group', patch.muscle_group);
	if (patch.equipment !== undefined) put('equipment', patch.equipment);
	if (patch.unilateral !== undefined) put('unilateral', patch.unilateral ? 1 : 0);
	if (patch.notes !== undefined) put('notes', patch.notes);
	if (patch.archived !== undefined) put('archived_at', patch.archived ? new Date().toISOString() : null);
	if (!sets.length) return;
	const stmts = [stmt(db, `UPDATE exercises SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ? AND user_id = ?`, ...vals, id, userId)];
	// Keep the old name findable (imports, the agent, autocomplete).
	if (patch.name && patch.name !== ex.name) {
		stmts.push(stmt(db, 'INSERT OR IGNORE INTO exercise_aliases (exercise_id, user_id, alias) VALUES (?, ?, ?)', id, userId, ex.name));
		stmts.push(stmt(db, 'DELETE FROM exercise_aliases WHERE user_id = ? AND alias = ? COLLATE NOCASE', userId, patch.name));
	}
	await batch(db, stmts);
}

export interface MergePreview {
	target: { id: string; name: string };
	sources: { id: string; name: string; workouts: number; templates: number }[];
}

export async function mergePreview(db: DB, userId: string, sourceIds: string[], targetId: string): Promise<MergePreview> {
	const ids = [...new Set(sourceIds)].filter((x) => x !== targetId);
	if (!ids.length) error(400, 'Pick at least one other exercise to merge into the target');
	const target = await getExercise(db, userId, targetId);
	if (!target) error(404, 'Target exercise not found');
	const rows = await all<{ id: string; name: string; workouts: number; templates: number }>(
		db,
		`SELECT x.id, x.name,
			(SELECT COUNT(*) FROM workout_exercises we WHERE we.exercise_id = x.id) AS workouts,
			(SELECT COUNT(*) FROM template_exercises te WHERE te.exercise_id = x.id) AS templates
		 FROM exercises x WHERE x.user_id = ? AND x.id IN (${marks(ids.length)})`,
		userId,
		...ids
	);
	if (rows.length !== ids.length) error(404, 'Some exercises were not found');
	return { target: { id: target.id, name: target.name }, sources: rows };
}

/** Move all history and template usage of `sourceIds` onto `targetId`; old names become aliases. */
export async function mergeExercises(db: DB, userId: string, sourceIds: string[], targetId: string): Promise<MergePreview> {
	const preview = await mergePreview(db, userId, sourceIds, targetId);
	const ids = preview.sources.map((s) => s.id);
	const m = marks(ids.length);
	await batch(db, [
		stmt(db, `UPDATE workout_exercises SET exercise_id = ? WHERE exercise_id IN (${m})`, targetId, ...ids),
		stmt(db, `UPDATE template_exercises SET exercise_id = ? WHERE exercise_id IN (${m})`, targetId, ...ids),
		stmt(db, `UPDATE exercise_aliases SET exercise_id = ? WHERE exercise_id IN (${m})`, targetId, ...ids),
		stmt(
			db,
			`INSERT OR IGNORE INTO exercise_aliases (exercise_id, user_id, alias)
			 SELECT ?, user_id, name FROM exercises WHERE user_id = ? AND id IN (${m})`,
			targetId,
			userId,
			...ids
		),
		stmt(db, `DELETE FROM exercises WHERE user_id = ? AND id IN (${m})`, userId, ...ids),
		stmt(db, "UPDATE exercises SET updated_at = datetime('now') WHERE id = ?", targetId)
	]);
	return preview;
}

/** Delete an unused exercise; used ones must be archived or merged instead. */
export async function deleteExercise(db: DB, userId: string, id: string): Promise<void> {
	const used = await first<{ n: number }>(
		db,
		`SELECT (SELECT COUNT(*) FROM workout_exercises WHERE exercise_id = ?) + (SELECT COUNT(*) FROM template_exercises WHERE exercise_id = ?) AS n`,
		id,
		id
	);
	if (used && used.n > 0) error(409, 'This exercise has history. Archive or merge it instead.');
	const n = await run(db, 'DELETE FROM exercises WHERE id = ? AND user_id = ?', id, userId);
	if (!n) error(404, 'Exercise not found');
}

export interface HistoryEntry {
	workout_id: string;
	date: string;
	title: string;
	notes: string | null;
	sets: SetRow[];
}

/** Every logged session of an exercise, newest first. */
export async function exerciseHistory(db: DB, userId: string, exerciseId: string, limit = 500): Promise<HistoryEntry[]> {
	const rows = await all<{
		workout_id: string;
		date: string;
		title: string;
		we_id: string;
		notes: string | null;
		id: string | null;
		reps: number | null;
		weight_kg: number | null;
		kind: SetRow['kind'];
		rpe: number | null;
		side: SetRow['side'];
	}>(
		db,
		`SELECT w.id AS workout_id, w.date, w.title, we.id AS we_id, we.notes,
			s.id, s.reps, s.weight_kg, s.kind, s.rpe, s.side
		 FROM workout_exercises we
		 JOIN workouts w ON w.id = we.workout_id
		 LEFT JOIN sets s ON s.workout_exercise_id = we.id
		 WHERE w.user_id = ? AND we.exercise_id = ?
		   AND we.workout_id IN (SELECT w2.id FROM workouts w2 JOIN workout_exercises we2 ON we2.workout_id = w2.id
		                          WHERE w2.user_id = ? AND we2.exercise_id = ? ORDER BY w2.date DESC LIMIT ?)
		 ORDER BY w.date DESC, w.created_at DESC, we.position, s.position`,
		userId,
		exerciseId,
		userId,
		exerciseId,
		limit
	);
	const out: HistoryEntry[] = [];
	const byWe = new Map<string, HistoryEntry>();
	for (const r of rows) {
		let e = byWe.get(r.we_id);
		if (!e) {
			e = { workout_id: r.workout_id, date: r.date, title: r.title, notes: r.notes, sets: [] };
			byWe.set(r.we_id, e);
			out.push(e);
		}
		if (r.id) e.sets.push({ id: r.id, reps: r.reps, weight_kg: r.weight_kg, kind: r.kind, rpe: r.rpe, side: r.side });
	}
	return out;
}

/**
 * The most recent sets for every exercise of a user (to prefill the editor and show
 * "last time" hints). Optionally ignores one workout (the one being edited).
 */
export async function lastSetsByExercise(
	db: DB,
	userId: string,
	excludeWorkoutId: string | null = null
): Promise<Record<string, { date: string; sets: SetRow[] }>> {
	const rows = await all<{ exercise_id: string; date: string; reps: number | null; weight_kg: number | null; kind: SetRow['kind']; rpe: number | null; side: SetRow['side'] }>(
		db,
		`WITH ranked AS (
			SELECT we.id, we.exercise_id, w.date,
				ROW_NUMBER() OVER (PARTITION BY we.exercise_id ORDER BY w.date DESC, w.created_at DESC, we.position DESC) AS rn
			FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id
			WHERE w.user_id = ? AND (? IS NULL OR w.id != ?)
		)
		SELECT r.exercise_id, r.date, s.reps, s.weight_kg, s.kind, s.rpe, s.side
		FROM ranked r JOIN sets s ON s.workout_exercise_id = r.id
		WHERE r.rn = 1
		ORDER BY r.exercise_id, s.position`,
		userId,
		excludeWorkoutId,
		excludeWorkoutId
	);
	const out: Record<string, { date: string; sets: SetRow[] }> = {};
	for (const r of rows) {
		(out[r.exercise_id] ??= { date: r.date, sets: [] }).sets.push({ reps: r.reps, weight_kg: r.weight_kg, kind: r.kind, rpe: r.rpe, side: r.side });
	}
	return out;
}
