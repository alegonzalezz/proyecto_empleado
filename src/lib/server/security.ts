export interface SecurityHeaderOptions {
	/** Agrega Strict-Transport-Security (HSTS) solo en producción / HTTPS */
	includeHsts: boolean;
}

const STATIC_SECURITY_HEADERS: Record<string, string> = {
	'X-Frame-Options': 'DENY',
	'X-Content-Type-Options': 'nosniff',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
	'X-Permitted-Cross-Domain-Policies': 'none'
};

/**
 * Aplica headers de hardening a una respuesta HTTP del Worker.
 * La cabecera Content-Security-Policy (con nonce automático por request)
 * es generada por SvelteKit desde `vite.config.ts`.
 */
export function applySecurityHeaders(response: Response, options: SecurityHeaderOptions): Response {
	for (const [header, value] of Object.entries(STATIC_SECURITY_HEADERS)) {
		if (!response.headers.has(header)) {
			response.headers.set(header, value);
		}
	}

	if (options.includeHsts && !response.headers.has('Strict-Transport-Security')) {
		response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
	}

	if (!response.headers.has('Cache-Control')) {
		response.headers.set('Cache-Control', 'private, no-store');
	}

	return response;
}
