import { dev } from '$app/env';
import { fail, redirect } from '@sveltejs/kit';
import { CHANGE_PASSWORD_PATH } from '#lib/server/auth-guard.ts';
import { extractFieldErrors, loginSchema } from '#lib/server/schemas.ts';
import { getAppEnv } from '#lib/server/supabase.ts';
import { verifyTurnstileToken } from '#lib/server/turnstile.ts';
import type { Actions, PageServerLoad } from './$types';

const GENERIC_LOGIN_ERROR =
	'No pudimos iniciar sesión. Verificá tu email y contraseña, o contactá al equipo.';

export const load: PageServerLoad = async ({ platform, url }) => {
	const env = getAppEnv(platform);
	const turnstileSiteKey = env.PUBLIC_TURNSTILE_SITE_KEY?.trim() || null;
	const hasTurnstileSecret = Boolean(env.TURNSTILE_SECRET_KEY?.trim());
	const turnstileEnabled = Boolean(turnstileSiteKey && hasTurnstileSecret);
	const motivo = url.searchParams.get('motivo');

	return {
		turnstileSiteKey: turnstileEnabled ? turnstileSiteKey : null,
		turnstileMissingInProd: !dev && !turnstileEnabled,
		devTurnstileBypass: dev && !turnstileEnabled,
		motivo: motivo === 'salio' || motivo === 'sin_acceso' ? motivo : null
	};
};

export const actions: Actions = {
	default: async ({ locals, platform, request }) => {
		const formData = await request.formData();
		const rawEmail = typeof formData.get('email') === 'string' ? String(formData.get('email')) : '';
		const rawPassword =
			typeof formData.get('password') === 'string' ? String(formData.get('password')) : '';
		const turnstileToken =
			typeof formData.get('cf-turnstile-response') === 'string'
				? String(formData.get('cf-turnstile-response'))
				: '';

		const parsed = loginSchema.safeParse({
			email: rawEmail,
			password: rawPassword
		});

		if (!parsed.success) {
			return fail(400, {
				error: parsed.error.issues[0]?.message ?? 'Completá tu email y contraseña.',
				fieldErrors: extractFieldErrors(parsed.error),
				email: rawEmail.trim()
			});
		}

		const env = getAppEnv(platform);
		const siteKey = env.PUBLIC_TURNSTILE_SITE_KEY?.trim();
		const secretKey = env.TURNSTILE_SECRET_KEY?.trim();
		const turnstileConfigured = Boolean(siteKey && secretKey);

		if (!dev && !turnstileConfigured) {
			return fail(500, {
				error: 'El inicio de sesión no está disponible temporalmente. Contactá al equipo.',
				fieldErrors: {} as Record<string, string[]>,
				email: parsed.data.email
			});
		}

		if (turnstileConfigured && secretKey) {
			const remoteIp =
				request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for');
			const verification = await verifyTurnstileToken({
				secretKey,
				token: turnstileToken,
				remoteIp
			});

			if (!verification.success) {
				return fail(400, {
					error: 'Completá la verificación de seguridad antes de ingresar.',
					fieldErrors: {} as Record<string, string[]>,
					email: parsed.data.email
				});
			}
		}

		const { data: authData, error: authError } = await locals.supabase.auth.signInWithPassword({
			email: parsed.data.email,
			password: parsed.data.password
		});

		if (authError || !authData.user) {
			return fail(401, {
				error: GENERIC_LOGIN_ERROR,
				fieldErrors: {} as Record<string, string[]>,
				email: parsed.data.email
			});
		}

		// Verificar que el usuario corresponda a un empleado activo vía RPC security definer
		const { data: empleadoId, error: empleadoError } = await locals.supabase.rpc('mi_empleado_id');

		if (empleadoError || !empleadoId) {
			await locals.supabase.auth.signOut().catch(() => undefined);
			return fail(401, {
				error: GENERIC_LOGIN_ERROR,
				fieldErrors: {} as Record<string, string[]>,
				email: parsed.data.email
			});
		}

		const mustChangePassword = authData.user.user_metadata?.must_change_password === true;
		redirect(303, mustChangePassword ? CHANGE_PASSWORD_PATH : '/');
	}
};
