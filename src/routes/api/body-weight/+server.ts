import { bodyWeightInput } from '#lib/domain/schemas.ts';
import { parse, readJson } from '#lib/server/db.ts';
import { me, ok } from '#lib/server/http.ts';
import { bodyWeights, upsertBodyWeight } from '#lib/server/repo/stats.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => ok(await bodyWeights(locals.db, me(locals).id));

export const POST: RequestHandler = async ({ locals, request }) => {
	const { date, weight_kg } = parse(bodyWeightInput, await readJson(request));
	await upsertBodyWeight(locals.db, me(locals).id, date, weight_kg);
	return ok(await bodyWeights(locals.db, me(locals).id));
};
