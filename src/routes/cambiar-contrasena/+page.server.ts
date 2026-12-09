import { fail, redirect } from '@sveltejs/kit';
import { LOGIN_PATH } from '#lib/server/auth-guard.ts';
import { changePasswordSchema, extractFieldErrors } from '#lib/server/schemas.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) {
		redirect(303, LOGIN_PATH);
	}

	return {
		mustChangePassword: locals.user.mustChangePassword
	};
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		if (!locals.user) {
			redirect(303, LOGIN_PATH);
		}

		const formData = await request.formData();
		const currentPassword =
			typeof formData.get('current_password') === 'string'
				? String(formData.get('current_password'))
				: '';
		const newPassword =
			typeof formData.get('new_password') === 'string' ? String(formData.get('new_password')) : '';
		const confirmPassword =
			typeof formData.get('confirm_password') === 'string'
				? String(formData.get('confirm_password'))
				: '';

		const parsed = changePasswordSchema.safeParse({
			current_password: currentPassword,
			new_password: newPassword,
			confirm_password: confirmPassword
		});

		if (!parsed.success) {
			return fail(400, {
				error: parsed.error.issues[0]?.message ?? 'Revisá los campos del formulario.',
				fieldErrors: extractFieldErrors(parsed.error)
			});
		}

		// Re-verificar la contraseña actual antes de permitir el cambio
		const { error: verifyError } = await locals.supabase.auth.signInWithPassword({
			email: locals.user.email,
			password: parsed.data.current_password
		});

		if (verifyError) {
			return fail(400, {
				error: 'La contraseña actual no es correcta.',
				fieldErrors: {
					current_password: ['La contraseña actual no es correcta.']
				} as Record<string, string[]>
			});
		}

		const { error: updateError } = await locals.supabase.auth.updateUser({
			password: parsed.data.new_password,
			data: {
				must_change_password: false
			}
		});

		if (updateError) {
			return fail(400, {
				error: 'No se pudo actualizar la contraseña. Intentá con otra clave más segura.',
				fieldErrors: {} as Record<string, string[]>
			});
		}

		const destination = locals.user.mustChangePassword
			? '/?clave_actualizada=1'
			: '/cuenta?clave_actualizada=1';
		redirect(303, destination);
	}
};
