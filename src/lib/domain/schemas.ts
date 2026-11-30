// Input schemas shared by the HTTP API and the MCP agent tools.
import { z } from 'zod';
import { EQUIPMENT, MUSCLE_GROUPS } from './types.ts';
import { isDate } from './dates.ts';

const date = z.string().refine(isDate, 'must be a date YYYY-MM-DD');
const id = z.string().min(1).max(64);
const text = (max: number) => z.string().trim().max(max);

export const setInput = z.object({
	reps: z.number().int().min(0).max(1000).nullable().default(null),
	/** kg; null = bodyweight */
	weight_kg: z.number().min(0).max(2000).nullable().default(null),
	kind: z.enum(['warmup', 'working', 'drop', 'failure']).default('working'),
	rpe: z.number().min(1).max(10).nullable().default(null),
	side: z.enum(['L', 'R']).nullable().default(null)
});

export const workoutExerciseInput = z
	.object({
		/** Existing catalog exercise. Either this or `name`. */
		exercise_id: id.optional(),
		/** Name; matched case-insensitively (incl. aliases), created if new. */
		name: text(100).min(1).optional(),
		notes: text(1000).nullable().default(null),
		sets: z.array(setInput).max(50).default([])
	})
	.refine((e) => e.exercise_id || e.name, 'exercise_id or name is required');

export const workoutInput = z.object({
	title: text(200).min(1),
	kind: z.enum(['strength', 'run', 'ride', 'walk', 'hike', 'swim', 'other']).default('strength'),
	tag: text(50).nullable().default(null),
	date,
	started_at: z.string().max(40).nullable().default(null),
	duration_s: z.number().int().min(0).max(7 * 86400).nullable().default(null),
	distance_m: z.number().min(0).max(1_000_000).nullable().default(null),
	notes: text(5000).nullable().default(null),
	visibility: z.enum(['private', 'friends']).default('private'),
	exercises: z.array(workoutExerciseInput).max(60).default([])
});
export type WorkoutInput = z.infer<typeof workoutInput>;
export type WorkoutExerciseInput = z.infer<typeof workoutExerciseInput>;
export type SetInput = z.infer<typeof setInput>;

export const exerciseInput = z.object({
	name: text(100).min(1),
	muscle_group: z.enum(MUSCLE_GROUPS).nullable().default(null),
	equipment: z.enum(EQUIPMENT).nullable().default(null),
	unilateral: z.boolean().default(false),
	notes: text(1000).nullable().default(null)
});
export const exercisePatch = exerciseInput.partial().extend({ archived: z.boolean().optional() });
export type ExerciseInput = z.infer<typeof exerciseInput>;
export type ExercisePatch = z.infer<typeof exercisePatch>;

export const templateInput = z.object({
	title: text(200).min(1),
	tag: text(50).nullable().default(null),
	notes: text(2000).nullable().default(null),
	exercises: z
		.array(
			z
				.object({
					exercise_id: id.optional(),
					name: text(100).min(1).optional(),
					target_sets: z.number().int().min(1).max(20).default(3),
					target_reps: z.number().int().min(1).max(100).nullable().default(null),
					notes: text(500).nullable().default(null)
				})
				.refine((e) => e.exercise_id || e.name, 'exercise_id or name is required')
		)
		.max(40)
		.default([])
});
export type TemplateInput = z.infer<typeof templateInput>;

export const bodyWeightInput = z.object({ date, weight_kg: z.number().min(20).max(400) });

export const settingsInput = z.object({
	name: text(60).min(1).optional(),
	bio: text(300).nullable().optional(),
	unit: z.enum(['kg', 'lbs']).optional(),
	default_visibility: z.enum(['private', 'friends']).optional()
});

export const commentInput = z.object({ body: text(1000).min(1) });

/** Turn a zod error into one readable line. */
export function issueText(err: z.ZodError): string {
	return err.issues
		.slice(0, 3)
		.map((i) => (i.path.length ? `${i.path.join('.')}: ` : '') + i.message)
		.join('; ');
}
