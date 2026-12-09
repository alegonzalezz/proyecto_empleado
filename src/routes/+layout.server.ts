import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, url }) => {
	const authenticated = Boolean(locals.user && locals.empleadoId);

	return {
		authenticated,
		user: locals.user
			? {
					email: locals.user.email,
					mustChangePassword: locals.user.mustChangePassword
				}
			: null,
		claveActualizada: url.searchParams.get('clave_actualizada') === '1'
	};
};
