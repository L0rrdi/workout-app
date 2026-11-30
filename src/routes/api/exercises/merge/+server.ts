import { z } from 'zod';
import { parse, readJson } from '#lib/server/db.ts';
import { me, ok } from '#lib/server/http.ts';
import { mergeExercises, mergePreview } from '#lib/server/repo/exercises.ts';
import type { RequestHandler } from './$types';

const body = z.object({
	source_ids: z.array(z.string()).min(1).max(50),
	target_id: z.string(),
	/** false → only return what would change */
	confirm: z.boolean().default(false)
});

export const POST: RequestHandler = async ({ locals, request }) => {
	const b = parse(body, await readJson(request));
	const userId = me(locals).id;
	if (!b.confirm) return ok({ preview: await mergePreview(locals.db, userId, b.source_ids, b.target_id) });
	return ok({ merged: await mergeExercises(locals.db, userId, b.source_ids, b.target_id) });
};
