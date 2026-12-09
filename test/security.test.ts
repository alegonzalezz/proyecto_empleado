import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applySecurityHeaders } from '../src/lib/server/security.ts';

describe('Headers de seguridad HTTP', () => {
	it('agrega los headers de hardening y HSTS en producción HTTPS', () => {
		const res = applySecurityHeaders(new Response('ok'), { includeHsts: true });

		assert.equal(res.headers.get('X-Frame-Options'), 'DENY');
		assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff');
		assert.equal(res.headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
		assert.equal(
			res.headers.get('Permissions-Policy'),
			'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
		);
		assert.equal(res.headers.get('X-Permitted-Cross-Domain-Policies'), 'none');
		assert.equal(
			res.headers.get('Strict-Transport-Security'),
			'max-age=31536000; includeSubDomains'
		);
		assert.equal(res.headers.get('Cache-Control'), 'private, no-store');
	});

	it('omite HSTS en desarrollo local sin HTTPS y respeta Cache-Control existente', () => {
		const res = applySecurityHeaders(
			new Response('no', { status: 401, headers: { 'Cache-Control': 'no-store' } }),
			{ includeHsts: false }
		);

		assert.equal(res.headers.get('Strict-Transport-Security'), null);
		assert.equal(res.headers.get('Cache-Control'), 'no-store');
		assert.equal(res.headers.get('X-Frame-Options'), 'DENY');
	});
});
