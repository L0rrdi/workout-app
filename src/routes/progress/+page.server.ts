import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Progress now lives on the You tab.
export const load: PageServerLoad = () => redirect(301, '/you');
