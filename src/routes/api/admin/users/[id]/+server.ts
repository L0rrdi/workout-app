import { z } from 'zod';
import { parse, readJson } from '#lib/server/db.ts';
import { me, ok } from '#lib/server/http.ts';
import { deleteUser, setRole, signOutEverywhere } from '#lib/server/repo/users.ts';
import type { RequestHandler } from './$types';

// /api/admin/* is gated to role = 'admin' in hooks.server.ts.

export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	const b = parse(z.object({ role: z.enum(['user', 'admin']).optional(), sign_out: z.boolean().optional() }), await readJson(request));
	if (b.role) await setRole(locals.db, params.id, b.role);
	if (b.sign_out) await signOutEverywhere(locals.db, params.id);
	return ok();
};

export const DELETE: RequestHandler = async ({ locals, params }) => {
	await deleteUser(locals.db, me(locals).id, params.id);
	return ok();
};
