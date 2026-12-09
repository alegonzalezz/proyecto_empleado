import { dev } from '$app/env';
import type { Handle } from '@sveltejs/kit/hooks';
import { applySecurityHeaders } from '#lib/server/security.ts';

/**
 * Hook global del Worker de la App de Empleados (Fase 0):
 * Aplica headers de hardening HTTP (la CSP con nonce la inyecta SvelteKit).
 * La autenticación con Supabase Auth y el guard de rutas se incorporan en Fase 3.
 */
export const handle: Handle = async ({ event, resolve }) => {
	const includeHsts = !dev && event.url.protocol === 'https:';
	const response = await resolve(event);
	return applySecurityHeaders(response, { includeHsts });
};
