import { z } from 'zod';
import { parse, readJson } from '#lib/server/db.ts';
import { me, ok } from '#lib/server/http.ts';
import { deleteAllData } from '#lib/server/repo/users.ts';
import type { RequestHandler } from './$types';

/** Delete all of the user's training data. Body must be { confirm: "DELETE" }. */
export const DELETE: RequestHandler = async ({ locals, request }) => {
	parse(z.object({ confirm: z.literal('DELETE') }), await readJson(request));
	await deleteAllData(locals.db, me(locals).id);
	return ok();
};
