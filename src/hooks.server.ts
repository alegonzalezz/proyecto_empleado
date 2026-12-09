import { dev } from '$app/env';
import type { Handle } from '@sveltejs/kit/hooks';
import { LOGIN_PATH, resolveAuthRedirect } from '#lib/server/auth-guard.ts';
import { applySecurityHeaders } from '#lib/server/security.ts';
import { createSupabaseEmpleadoClient } from '#lib/server/supabase.ts';

function redirectResponse(location: string, includeHsts: boolean): Response {
	return applySecurityHeaders(
		new Response(null, {
			status: 303,
			headers: {
				Location: location,
				'Cache-Control': 'no-store'
			}
		}),
		{ includeHsts }
	);
}

/**
 * Hook global del Worker de la App de Empleados:
 * 1) Crea el cliente SSR de Supabase con cookies httpOnly (publishable key, sin service_role).
 * 2) Valida la sesión contra Supabase Auth usando `auth.getUser()`.
 * 3) Resuelve el empleado activo del usuario vía `mi_empleado_id()`; si no está vinculado,
 *    está desactivado o el empleado no está activo/fue dado de baja, cierra sesión y bloquea el acceso.
 * 4) Redirige a `/login` sin sesión, o a `/cambiar-contrasena` si `must_change_password` es true.
 * 5) Aplica headers de hardening HTTP (la CSP con nonce la inyecta SvelteKit).
 */
export const handle: Handle = async ({ event, resolve }) => {
	const includeHsts = !dev && event.url.protocol === 'https:';
	event.locals.user = null;
	event.locals.empleadoId = null;

	try {
		event.locals.supabase = createSupabaseEmpleadoClient(event);
	} catch {
		return applySecurityHeaders(
			new Response('Error de configuración del servidor.', {
				status: 500,
				headers: {
					'Content-Type': 'text/plain; charset=utf-8',
					'Cache-Control': 'no-store'
				}
			}),
			{ includeHsts }
		);
	}

	const {
		data: { user },
		error: userError
	} = await event.locals.supabase.auth.getUser();

	if (!userError && user) {
		const { data: empleadoId, error: empleadoError } =
			await event.locals.supabase.rpc('mi_empleado_id');

		if (empleadoError || !empleadoId) {
			await event.locals.supabase.auth.signOut().catch(() => undefined);
			if (event.url.pathname !== LOGIN_PATH) {
				return redirectResponse(`${LOGIN_PATH}?motivo=sin_acceso`, includeHsts);
			}
		} else {
			event.locals.user = {
				id: user.id,
				email: user.email ?? '',
				mustChangePassword: user.user_metadata?.must_change_password === true
			};
			event.locals.empleadoId = empleadoId;
		}
	}

	const redirectTo = resolveAuthRedirect({
		pathname: event.url.pathname,
		method: event.request.method,
		isAuthenticated: event.locals.user !== null && event.locals.empleadoId !== null,
		mustChangePassword: event.locals.user?.mustChangePassword === true
	});

	if (redirectTo) {
		return redirectResponse(redirectTo, includeHsts);
	}

	const response = await resolve(event, {
		filterSerializedResponseHeaders(name) {
			return name === 'content-range' || name === 'x-supabase-api-version';
		}
	});
	response.headers.set('Cache-Control', 'private, no-store');
	return applySecurityHeaders(response, { includeHsts });
};
