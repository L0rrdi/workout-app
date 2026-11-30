import { adminOverview } from '#lib/server/repo/users.ts';
import type { PageServerLoad } from './$types';

// Gated to role = 'admin' in hooks.server.ts.
export const load: PageServerLoad = async ({ locals }) => adminOverview(locals.db);
