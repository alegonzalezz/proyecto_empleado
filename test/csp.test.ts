import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CSP_DIRECTIVES, TURNSTILE_ORIGIN } from '../src/lib/csp.ts';

describe('Content-Security-Policy', () => {
	it('permite el script y el iframe de Cloudflare Turnstile', () => {
		assert.ok(CSP_DIRECTIVES['script-src'].includes(TURNSTILE_ORIGIN));
		assert.deepEqual(CSP_DIRECTIVES['frame-src'], [TURNSTILE_ORIGIN]);
	});

	it('no permite scripts inline ni eval (el nonce lo agrega SvelteKit)', () => {
		const scriptSrc: readonly string[] = CSP_DIRECTIVES['script-src'];
		assert.ok(!scriptSrc.includes('unsafe-inline'));
		assert.ok(!scriptSrc.includes('unsafe-eval'));
	});

	it('bloquea framing, plugins y envíos de formularios a otros orígenes', () => {
		assert.deepEqual(CSP_DIRECTIVES['frame-ancestors'], ['none']);
		assert.deepEqual(CSP_DIRECTIVES['object-src'], ['none']);
		assert.deepEqual(CSP_DIRECTIVES['form-action'], ['self']);
		assert.deepEqual(CSP_DIRECTIVES['connect-src'], ['self']);
	});
});
