import { me } from '#lib/server/http.ts';
import { friendsOverview } from '#lib/server/repo/social.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => friendsOverview(locals.db, me(locals).id);
