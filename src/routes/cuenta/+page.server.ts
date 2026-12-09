import { redirect } from '@sveltejs/kit';
import { LOGIN_PATH } from '#lib/server/auth-guard.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) {
		redirect(303, LOGIN_PATH);
	}

	return {
		email: locals.user.email
	};
};
