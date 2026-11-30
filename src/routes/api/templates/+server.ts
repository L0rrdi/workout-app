import { z } from 'zod';
import { templateInput } from '#lib/domain/schemas.ts';
import { parse, readJson } from '#lib/server/db.ts';
import { me, ok } from '#lib/server/http.ts';
import { listTemplates, saveTemplate, templateFromWorkout } from '#lib/server/repo/templates.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => ok(await listTemplates(locals.db, me(locals).id));

/** Body: a template, or { from_workout_id, title? } to copy a logged workout. */
export const POST: RequestHandler = async ({ locals, request }) => {
	const userId = me(locals).id;
	const raw = await readJson(request);
	const from = z.object({ from_workout_id: z.string(), title: z.string().trim().min(1).max(200).optional() }).safeParse(raw);
	const input = from.success
		? { ...(await templateFromWorkout(locals.db, userId, from.data.from_workout_id)), ...(from.data.title ? { title: from.data.title } : {}) }
		: parse(templateInput, raw);
	return ok({ id: await saveTemplate(locals.db, userId, input) }, 201);
};
