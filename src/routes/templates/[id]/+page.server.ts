import { error } from '@sveltejs/kit';
import { me } from '#lib/server/http.ts';
import { listExercises } from '#lib/server/repo/exercises.ts';
import { getTemplate } from '#lib/server/repo/templates.ts';
import type { PageServerLoad } from './$types';

// /templates/new and /templates/<id> share this page.
export const load: PageServerLoad = async ({ locals, params }) => {
	const user = me(locals);
	const catalog = await listExercises(locals.db, user.id);
	if (params.id === 'new') return { template: null, catalog };
	const template = await getTemplate(locals.db, user.id, params.id);
	if (!template) error(404, 'Routine not found');
	return { template, catalog };
};
