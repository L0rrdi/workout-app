// Stateless MCP server (Streamable HTTP, JSON responses) exposing the user's workout data
// to Claude. Every tool runs as the OAuth-authenticated user through the same repositories
// and zod schemas as the web app's API.
import { isHttpError } from '@sveltejs/kit';
import { z } from 'zod';
import { today as todayIn, addDays, weekStart, weekStreak } from '#lib/domain/dates.ts';
import { exercisePatch, exerciseInput, templateInput, workoutInput, bodyWeightInput, issueText } from '#lib/domain/schemas.ts';
import { EQUIPMENT, MUSCLE_GROUPS, type SessionUser } from '#lib/domain/types.ts';
import type { DB } from './db.ts';
import {
	createExercise,
	exerciseHistory,
	getExercise,
	listExercises,
	mergeExercises,
	mergePreview,
	updateExercise
} from './repo/exercises.ts';
import { deleteWorkout, getWorkout, listWorkouts, saveWorkout, workoutPrs } from './repo/workouts.ts';
import { deleteTemplate, listTemplates, saveTemplate } from './repo/templates.ts';
import { activityByDate, bodyWeights, setsByMuscle, topLifts, totals, upsertBodyWeight, weekly } from './repo/stats.ts';

export const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const SERVER_INFO = { name: 'workout', title: 'Workout', version: '2.0.0' };

const INSTRUCTIONS = `This is the user's personal workout log. All weights are in kilograms (weight_kg); null weight = bodyweight. Dates are local calendar dates YYYY-MM-DD.
The exercise catalog is per user: workouts reference catalog exercises by exercise_id, or by name (matched case-insensitively, including aliases; unknown names create a new catalog entry).
When organizing: prefer merge_exercises to combine duplicates (history moves to the target, old names become aliases), and update_exercises to set muscle_group / equipment / unilateral in bulk. Destructive tools need confirm=true; call them with confirm=false first to preview, show the user, then confirm.
The user's display unit is in get_profile; convert when talking to them.`;

type Ctx = { db: DB; user: SessionUser; tz: string };
type Tool = {
	name: string;
	title: string;
	description: string;
	schema: z.ZodType;
	annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean };
	run: (args: never, ctx: Ctx) => Promise<unknown>;
};

const id = z.string().min(1).describe('id');
const confirm = z.boolean().default(false).describe('false = preview only; true = apply');

function tool<S extends z.ZodType>(t: Omit<Tool, 'schema' | 'run'> & { schema: S; run: (args: z.infer<S>, ctx: Ctx) => Promise<unknown> }): Tool {
	return t as unknown as Tool;
}

const TOOLS: Tool[] = [
	tool({
		name: 'get_profile',
		title: 'Profile and summary',
		description: "The user's name, display unit, sharing default, and all-time / this-week totals.",
		schema: z.object({}),
		annotations: { readOnlyHint: true },
		run: async (_, { db, user, tz }) => {
			const t = todayIn(tz);
			const [all, week, act] = await Promise.all([totals(db, user.id), totals(db, user.id, weekStart(t)), activityByDate(db, user.id, addDays(t, -400))]);
			return { name: user.name, unit: user.unit, default_visibility: user.default_visibility, today: t, totals: all, this_week: week, week_streak: weekStreak(act.map((a) => a.date), t) };
		}
	}),
	tool({
		name: 'list_workouts',
		title: 'List workouts',
		description: 'Workout summaries, newest first: title, date, kind, set count, volume_kg, exercise names. Filter by text or date range.',
		schema: z.object({
			q: z.string().max(100).optional().describe('search title, notes and exercise names'),
			from: z.string().optional().describe('YYYY-MM-DD inclusive'),
			to: z.string().optional().describe('YYYY-MM-DD inclusive'),
			limit: z.number().int().min(1).max(200).default(30),
			offset: z.number().int().min(0).default(0)
		}),
		annotations: { readOnlyHint: true },
		run: (a, { db, user }) => listWorkouts(db, user.id, a)
	}),
	tool({
		name: 'get_workout',
		title: 'Get workout',
		description: 'One workout with every exercise and set (weight_kg, reps, kind warmup|working|drop|failure, rpe, side) and the personal records it set.',
		schema: z.object({ id }),
		annotations: { readOnlyHint: true },
		run: async ({ id }, { db, user }) => {
			const w = await getWorkout(db, id);
			if (!w || w.user_id !== user.id) throw new Error('Workout not found');
			return { ...w, prs: await workoutPrs(db, w) };
		}
	}),
	tool({
		name: 'create_workout',
		title: 'Log a workout',
		description: 'Log a workout. Each exercise needs exercise_id or name; sets are listed in order with weight_kg (kg!) and reps. Returns the new id.',
		schema: workoutInput,
		run: async (a, { db, user }) => ({ id: await saveWorkout(db, user.id, a, { source: 'agent' }) })
	}),
	tool({
		name: 'update_workout',
		title: 'Replace a workout',
		description: 'Replace an existing workout entirely (title, date, notes and the full list of exercises and sets). Read it with get_workout first and send the edited version.',
		schema: z.object({ id, workout: workoutInput }),
		annotations: { idempotentHint: true },
		run: async ({ id, workout }, { db, user }) => ({ id: await saveWorkout(db, user.id, workout, { id }) })
	}),
	tool({
		name: 'delete_workout',
		title: 'Delete a workout',
		description: 'Delete a workout and its sets. With confirm=false returns what would be deleted.',
		schema: z.object({ id, confirm }),
		annotations: { destructiveHint: true },
		run: async ({ id, confirm }, { db, user }) => {
			const w = await getWorkout(db, id);
			if (!w || w.user_id !== user.id) throw new Error('Workout not found');
			if (!confirm) return { preview: { id, title: w.title, date: w.date, exercises: w.exercises.length, sets: w.exercises.reduce((n, e) => n + e.sets.length, 0) } };
			await deleteWorkout(db, user.id, id);
			return { deleted: id };
		}
	}),
	tool({
		name: 'list_exercises',
		title: 'Exercise catalog',
		description: 'Every exercise with id, name, muscle_group, equipment, unilateral, times performed, last_date, best_e1rm and max_weight (kg).',
		schema: z.object({ include_archived: z.boolean().default(false) }),
		annotations: { readOnlyHint: true },
		run: ({ include_archived }, { db, user }) => listExercises(db, user.id, { includeArchived: include_archived })
	}),
	tool({
		name: 'get_exercise_history',
		title: 'Exercise history',
		description: 'Every logged session of one exercise (newest first) with its sets, plus its aliases.',
		schema: z.object({ exercise_id: id, limit: z.number().int().min(1).max(200).default(30) }),
		annotations: { readOnlyHint: true },
		run: async ({ exercise_id, limit }, { db, user }) => {
			const ex = await getExercise(db, user.id, exercise_id);
			if (!ex) throw new Error('Exercise not found');
			return { exercise: ex, sessions: await exerciseHistory(db, user.id, exercise_id, limit) };
		}
	}),
	tool({
		name: 'create_exercise',
		title: 'Create exercise',
		description: `Add a catalog exercise. muscle_group: ${MUSCLE_GROUPS.join(', ')}. equipment: ${EQUIPMENT.join(', ')}.`,
		schema: exerciseInput,
		run: async (a, { db, user }) => ({ id: await createExercise(db, user.id, a) })
	}),
	tool({
		name: 'update_exercises',
		title: 'Update exercises (bulk)',
		description: 'Rename or set muscle_group / equipment / unilateral / notes / archived for one or many exercises in one call. Renaming keeps the old name as an alias. Fails on a name clash — merge instead.',
		schema: z.object({ updates: z.array(exercisePatch.extend({ id })).min(1).max(100) }),
		annotations: { idempotentHint: true },
		run: async ({ updates }, { db, user }) => {
			const results: { id: string; ok: boolean; error?: string }[] = [];
			for (const { id, ...patch } of updates) {
				try {
					await updateExercise(db, user.id, id, patch);
					results.push({ id, ok: true });
				} catch (e) {
					results.push({ id, ok: false, error: errorText(e) });
				}
			}
			return { updated: results.filter((r) => r.ok).length, results };
		}
	}),
	tool({
		name: 'merge_exercises',
		title: 'Merge duplicate exercises',
		description: 'Combine duplicates: all history and routine entries of source_ids move to target_id, source names become aliases of the target, sources are deleted. confirm=false returns a preview with counts.',
		schema: z.object({ source_ids: z.array(id).min(1).max(50), target_id: id, confirm }),
		annotations: { destructiveHint: true },
		run: async ({ source_ids, target_id, confirm }, { db, user }) =>
			confirm ? { merged: await mergeExercises(db, user.id, source_ids, target_id) } : { preview: await mergePreview(db, user.id, source_ids, target_id) }
	}),
	tool({
		name: 'get_stats',
		title: 'Training stats',
		description: 'Weekly totals (workouts, sets, volume_kg, duration) for the last N weeks, working sets per muscle group over the last 30 days, and top lifts (best e1RM, kg) over the last 90 days.',
		schema: z.object({ weeks: z.number().int().min(1).max(104).default(12) }),
		annotations: { readOnlyHint: true },
		run: async ({ weeks }, { db, user, tz }) => {
			const t = todayIn(tz);
			const [w, m, l] = await Promise.all([weekly(db, user.id, t, weeks), setsByMuscle(db, user.id, addDays(t, -29)), topLifts(db, user.id, addDays(t, -90), 15)]);
			return { today: t, weekly: w, sets_by_muscle_30d: m, top_lifts_90d: l };
		}
	}),
	tool({
		name: 'list_routines',
		title: 'List routines',
		description: 'Saved routines (templates): title, tag, and exercises with target sets and reps.',
		schema: z.object({}),
		annotations: { readOnlyHint: true },
		run: (_, { db, user }) => listTemplates(db, user.id)
	}),
	tool({
		name: 'save_routine',
		title: 'Create or replace a routine',
		description: 'Create a routine, or replace one when id is given. Exercises by exercise_id or name, with target_sets and optional target_reps.',
		schema: z.object({ id: z.string().optional(), routine: templateInput }),
		run: async ({ id, routine }, { db, user }) => ({ id: await saveTemplate(db, user.id, routine, id) })
	}),
	tool({
		name: 'delete_routine',
		title: 'Delete a routine',
		description: 'Delete a routine (logged workouts are kept).',
		schema: z.object({ id, confirm }),
		annotations: { destructiveHint: true },
		run: async ({ id, confirm }, { db, user }) => {
			if (!confirm) return { preview: (await listTemplates(db, user.id)).find((t) => t.id === id) ?? null };
			await deleteTemplate(db, user.id, id);
			return { deleted: id };
		}
	}),
	tool({
		name: 'body_weight',
		title: 'Body weight log',
		description: 'Read the body-weight log, or add/replace the entry for a date when date and weight_kg are given.',
		schema: z.object({ date: z.string().optional(), weight_kg: z.number().optional() }),
		run: async (a, { db, user }) => {
			if (a.date && a.weight_kg != null) {
				const v = bodyWeightInput.parse(a);
				await upsertBodyWeight(db, user.id, v.date, v.weight_kg);
			}
			return bodyWeights(db, user.id);
		}
	})
];

const BY_NAME = new Map(TOOLS.map((t) => [t.name, t]));

function errorText(e: unknown): string {
	if (isHttpError(e)) return e.body.message;
	if (e instanceof z.ZodError) return issueText(e);
	return e instanceof Error ? e.message : 'Error';
}

export function toolList() {
	return TOOLS.map((t) => ({
		name: t.name,
		title: t.title,
		description: t.description,
		inputSchema: z.toJSONSchema(t.schema, { io: 'input', unrepresentable: 'any' }),
		...(t.annotations ? { annotations: t.annotations } : {})
	}));
}

type Rpc = { jsonrpc: '2.0'; id?: string | number | null; method: string; params?: Record<string, unknown> };

const ok = (id: Rpc['id'], result: unknown) => ({ jsonrpc: '2.0', id, result });
const fail = (id: Rpc['id'], code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

/** Handle one JSON-RPC message; returns null for notifications. */
export async function handleRpc(msg: Rpc, ctx: Ctx): Promise<object | null> {
	if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return fail(null, -32600, 'Invalid request');
	const isNotification = msg.id === undefined;
	switch (msg.method) {
		case 'initialize': {
			const asked = String(msg.params?.protocolVersion ?? '');
			return ok(msg.id, {
				protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
				capabilities: { tools: { listChanged: false } },
				serverInfo: SERVER_INFO,
				instructions: INSTRUCTIONS
			});
		}
		case 'ping':
			return ok(msg.id, {});
		case 'tools/list':
			return ok(msg.id, { tools: toolList() });
		case 'tools/call': {
			const t = BY_NAME.get(String(msg.params?.name));
			if (!t) return fail(msg.id, -32602, `Unknown tool ${String(msg.params?.name)}`);
			const parsed = t.schema.safeParse(msg.params?.arguments ?? {});
			if (!parsed.success) return ok(msg.id, { content: [{ type: 'text', text: `Invalid arguments: ${issueText(parsed.error)}` }], isError: true });
			try {
				const result = await t.run(parsed.data as never, ctx);
				return ok(msg.id, { content: [{ type: 'text', text: JSON.stringify(result) }] });
			} catch (e) {
				return ok(msg.id, { content: [{ type: 'text', text: errorText(e) }], isError: true });
			}
		}
		default:
			if (isNotification) return null;
			return fail(msg.id, -32601, `Method not found: ${msg.method}`);
	}
}
