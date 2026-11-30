import { error } from '@sveltejs/kit';
import type { TemplateFull } from '#lib/domain/types.ts';
import type { TemplateInput } from '#lib/domain/schemas.ts';
import { type DB, all, batch, first, stmt, uuid } from '../db.ts';
import { resolveExerciseIds } from './exercises.ts';
import { getWorkout } from './workouts.ts';

export async function listTemplates(db: DB, userId: string): Promise<TemplateFull[]> {
	const [ts, exs] = await Promise.all([
		all<Omit<TemplateFull, 'exercises'>>(db, 'SELECT id, title, tag, notes FROM templates WHERE user_id = ? ORDER BY position, created_at DESC', userId),
		all<TemplateFull['exercises'][number] & { template_id: string }>(
			db,
			`SELECT te.template_id, te.exercise_id, x.name, te.target_sets, te.target_reps, te.notes
			 FROM template_exercises te JOIN templates t ON t.id = te.template_id JOIN exercises x ON x.id = te.exercise_id
			 WHERE t.user_id = ? ORDER BY te.position`,
			userId
		)
	]);
	return ts.map((t) => ({
		...t,
		exercises: exs.filter((e) => e.template_id === t.id).map(({ template_id: _, ...e }) => e)
	}));
}

export async function getTemplate(db: DB, userId: string, id: string): Promise<TemplateFull | null> {
	return (await listTemplates(db, userId)).find((t) => t.id === id) ?? null;
}

export async function saveTemplate(db: DB, userId: string, input: TemplateInput, id?: string): Promise<string> {
	if (id && !(await first(db, 'SELECT 1 FROM templates WHERE id = ? AND user_id = ?', id, userId))) error(404, 'Template not found');
	const exerciseIds = await resolveExerciseIds(db, userId, input.exercises);
	const tid = id ?? uuid();
	const stmts = id
		? [
				stmt(db, "UPDATE templates SET title = ?, tag = ?, notes = ?, updated_at = datetime('now') WHERE id = ?", input.title, input.tag, input.notes, tid),
				stmt(db, 'DELETE FROM template_exercises WHERE template_id = ?', tid)
			]
		: [
				stmt(db, 'UPDATE templates SET position = position + 1 WHERE user_id = ?', userId),
				stmt(db, 'INSERT INTO templates (id, user_id, title, tag, notes, position) VALUES (?, ?, ?, ?, ?, 0)', tid, userId, input.title, input.tag, input.notes)
			];
	input.exercises.forEach((e, i) =>
		stmts.push(
			stmt(
				db,
				'INSERT INTO template_exercises (id, template_id, exercise_id, position, target_sets, target_reps, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
				uuid(),
				tid,
				exerciseIds[i],
				i,
				e.target_sets,
				e.target_reps,
				e.notes
			)
		)
	);
	await batch(db, stmts);
	return tid;
}

export async function deleteTemplate(db: DB, userId: string, id: string): Promise<void> {
	if (!(await first(db, 'SELECT 1 FROM templates WHERE id = ? AND user_id = ?', id, userId))) error(404, 'Template not found');
	await batch(db, [stmt(db, 'DELETE FROM template_exercises WHERE template_id = ?', id), stmt(db, 'DELETE FROM templates WHERE id = ?', id)]);
}

/** Template input from a logged workout: same exercises, working-set counts, top reps. */
export async function templateFromWorkout(db: DB, userId: string, workoutId: string): Promise<TemplateInput> {
	const w = await getWorkout(db, workoutId);
	if (!w || w.user_id !== userId) error(404, 'Workout not found');
	return {
		title: w.title,
		tag: w.tag,
		notes: null,
		exercises: w.exercises.map((e) => {
			const working = e.sets.filter((s) => s.kind !== 'warmup');
			return {
				exercise_id: e.exercise_id,
				target_sets: Math.max(1, Math.min(20, working.length || e.sets.length || 3)),
				target_reps: working[0]?.reps ?? null,
				notes: null
			};
		})
	};
}
