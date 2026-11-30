import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { workoutInput, issueText, type WorkoutInput } from '#lib/domain/schemas.ts';
import { fromDisplay } from '#lib/domain/units.ts';
import { readJson } from '#lib/server/db.ts';
import { me, ok } from '#lib/server/http.ts';
import { saveWorkout } from '#lib/server/repo/workouts.ts';
import type { RequestHandler } from './$types';

// Accepts the app's own workout format, or the older "sets x reps @ weight" format
// produced by the notes-to-JSON prompt: { title, date, exercises: [{ name, sets, reps, weight, unit }] }.
const legacy = z.object({
	title: z.string().trim().min(1).max(200),
	date: z.string(),
	notes: z.string().max(5000).nullish(),
	exercises: z.array(
		z.object({
			name: z.string().trim().min(1).max(100),
			sets: z.number().int().min(1).max(50),
			reps: z.number().int().min(0).max(1000),
			weight: z.number().min(0).nullable().optional(),
			unit: z.enum(['kg', 'lbs']).nullable().optional()
		})
	)
});

function toInput(raw: unknown): WorkoutInput {
	const direct = workoutInput.safeParse(raw);
	if (direct.success) return direct.data;
	const old = legacy.safeParse(raw);
	if (!old.success) throw new Error(issueText(direct.error));
	return workoutInput.parse({
		title: old.data.title,
		date: old.data.date,
		notes: old.data.notes ?? null,
		exercises: old.data.exercises.map((e) => ({
			name: e.name,
			sets: Array.from({ length: e.sets }, () => ({ reps: e.reps, weight_kg: fromDisplay(e.weight ?? null, e.unit ?? 'kg') }))
		}))
	});
}

export const POST: RequestHandler = async ({ locals, request }) => {
	const userId = me(locals).id;
	const body = await readJson(request);
	if (!Array.isArray(body)) error(400, 'Expected a JSON array of workouts');
	if (body.length > 500) error(400, 'At most 500 workouts per import');
	const inputs: WorkoutInput[] = [];
	for (let i = 0; i < body.length; i++) {
		try {
			inputs.push(toInput(body[i]));
		} catch (e) {
			error(400, `Workout ${i + 1}: ${e instanceof Error ? e.message : 'invalid'}`);
		}
	}
	for (const input of inputs) await saveWorkout(locals.db, userId, input, { source: 'import' });
	return ok({ imported: inputs.length });
};
