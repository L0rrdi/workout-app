import { error } from '@sveltejs/kit';
import type { SessionUser } from '#lib/domain/types.ts';

/** The signed-in user (hooks already guarantee one on protected routes). */
export function me(locals: App.Locals): SessionUser {
	if (!locals.user) error(401, 'Unauthorized');
	return locals.user;
}

export const ok = (data: unknown = { ok: true }, status = 200) => Response.json(data, { status });
