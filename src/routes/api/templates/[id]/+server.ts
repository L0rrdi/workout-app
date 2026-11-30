import { templateInput } from '#lib/domain/schemas.ts';
import { parse, readJson } from '#lib/server/db.ts';
import { me, ok } from '#lib/server/http.ts';
import { deleteTemplate, saveTemplate } from '#lib/server/repo/templates.ts';
import type { RequestHandler } from './$types';

export const PUT: RequestHandler = async ({ locals, params, request }) => {
	await saveTemplate(locals.db, me(locals).id, parse(templateInput, await readJson(request)), params.id);
	return ok({ id: params.id });
};

export const DELETE: RequestHandler = async ({ locals, params }) => {
	await deleteTemplate(locals.db, me(locals).id, params.id);
	return ok();
};
