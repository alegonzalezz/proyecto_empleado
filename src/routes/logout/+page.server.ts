import { redirect } from '@sveltejs/kit';
import { LOGIN_PATH } from '#lib/server/auth-guard.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	redirect(303, '/');
};

export const actions: Actions = {
	default: async ({ locals }) => {
		await locals.supabase.auth.signOut().catch(() => undefined);
		redirect(303, `${LOGIN_PATH}?motivo=salio`);
	}
};
