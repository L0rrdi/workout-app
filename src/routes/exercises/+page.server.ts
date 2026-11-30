import { me } from '#lib/server/http.ts';
import { listExercises } from '#lib/server/repo/exercises.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const archived = url.searchParams.has('archived');
	return { archived, exercises: await listExercises(locals.db, me(locals).id, { includeArchived: archived }) };
};
