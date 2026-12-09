import { dev } from '$app/env';
import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { RequestEvent } from '@sveltejs/kit';
import { env as workerEnv } from 'cloudflare:workers';
import type { Database } from './database.types';

export type SupabaseEmpleadoClient = SupabaseClient<Database>;

export function getAppEnv(platform?: App.Platform): Cloudflare.Env {
	return platform?.env ?? (workerEnv as Cloudflare.Env | undefined) ?? {};
}

/**
 * Crea un cliente SSR de Supabase por request usando SOLO la clave publishable/anon
 * y cookies `httpOnly`. La app de empleados nunca usa `service_role`.
 */
export function createSupabaseEmpleadoClient(event: RequestEvent): SupabaseEmpleadoClient {
	const env = getAppEnv(event.platform);
	const url = env.SUPABASE_URL?.trim();
	const publishableKey = env.SUPABASE_PUBLISHABLE_KEY?.trim();

	if (!url || !publishableKey) {
		throw new Error(
			'Faltan las credenciales de Supabase en el servidor (SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY).'
		);
	}

	const isSecure = !dev && event.url.protocol === 'https:';

	return createServerClient<Database>(url, publishableKey, {
		cookieOptions: {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: isSecure
		},
		cookies: {
			getAll() {
				return event.cookies.getAll();
			},
			setAll(cookiesToSet) {
				for (const { name, value, options } of cookiesToSet) {
					event.cookies.set(name, value, {
						...options,
						path: options.path ?? '/',
						httpOnly: true,
						sameSite: options.sameSite ?? 'lax',
						secure: isSecure
					});
				}
			}
		}
	});
}
