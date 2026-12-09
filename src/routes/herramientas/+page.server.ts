import { redirect } from '@sveltejs/kit';
import { LOGIN_PATH } from '#lib/server/auth-guard.ts';
import { getMisHerramientas, type MiHerramienta } from '#lib/server/herramientas.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user || !locals.empleadoId) {
		redirect(303, LOGIN_PATH);
	}

	try {
		const herramientas = await getMisHerramientas(locals.supabase);
		return {
			herramientas,
			errorMessage: null as string | null
		};
	} catch {
		return {
			herramientas: [] as MiHerramienta[],
			errorMessage:
				'No pudimos cargar tus herramientas en este momento. Intentá recargar la página.'
		};
	}
};
