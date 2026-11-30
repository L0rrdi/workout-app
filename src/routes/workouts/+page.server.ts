import { me } from '#lib/server/http.ts';
import { listWorkouts } from '#lib/server/repo/workouts.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const q = url.searchParams.get('q')?.trim() || undefined;
	return { q: q ?? '', workouts: await listWorkouts(locals.db, me(locals).id, { limit: 60, q }) };
};
