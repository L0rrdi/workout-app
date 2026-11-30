import { me } from '#lib/server/http.ts';
import { listTemplates } from '#lib/server/repo/templates.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({ templates: await listTemplates(locals.db, me(locals).id) });
