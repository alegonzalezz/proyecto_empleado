/**
 * Directivas de Content-Security-Policy de la app de empleados.
 * SvelteKit agrega automáticamente un nonce por request a `script-src` (`mode: 'auto'`).
 * Cloudflare Turnstile (login) necesita cargar su script y su iframe desde su origen.
 */
export const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';

export const CSP_DIRECTIVES = {
	'default-src': ['self'],
	'script-src': ['self', TURNSTILE_ORIGIN],
	'style-src': ['self', 'unsafe-inline'],
	'img-src': ['self', 'data:'],
	'font-src': ['self'],
	'connect-src': ['self'],
	'frame-src': [TURNSTILE_ORIGIN],
	'form-action': ['self'],
	'frame-ancestors': ['none'],
	'base-uri': ['self'],
	'object-src': ['none']
} as const satisfies Record<string, readonly string[]>;
