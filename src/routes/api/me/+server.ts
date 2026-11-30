import { settingsInput } from '#lib/domain/schemas.ts';
import { parse, readJson } from '#lib/server/db.ts';
import { me, ok } from '#lib/server/http.ts';
import { updateSettings } from '#lib/server/repo/users.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ locals }) => ok(me(locals));

export const PATCH: RequestHandler = async ({ locals, request }) => {
	await updateSettings(locals.db, me(locals).id, parse(settingsInput, await readJson(request)));
	return ok();
};
