import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { verifyTurnstileToken } from '../src/lib/server/turnstile.ts';

describe('Verificación de Cloudflare Turnstile', () => {
	it('falla cerrado cuando falta el token o el secreto', async () => {
		const missingToken = await verifyTurnstileToken({ secretKey: 'sec', token: '' });
		assert.equal(missingToken.success, false);
		assert.deepEqual(missingToken.errorCodes, ['missing-input']);

		const missingSecret = await verifyTurnstileToken({ secretKey: '   ', token: 'tok' });
		assert.equal(missingSecret.success, false);
		assert.deepEqual(missingSecret.errorCodes, ['missing-input']);
	});

	it('acepta una respuesta válida de siteverify y envía remoteip si se provee', async () => {
		let capturedBody: URLSearchParams | undefined;
		const fakeFetch: typeof fetch = async (_url, init) => {
			if (init?.body instanceof URLSearchParams) {
				capturedBody = init.body;
			}
			return new Response(JSON.stringify({ success: true }), { status: 200 });
		};

		const res = await verifyTurnstileToken({
			secretKey: 'sec',
			token: 'tok',
			remoteIp: '203.0.113.1',
			fetchFn: fakeFetch
		});

		assert.equal(res.success, true);
		assert.equal(capturedBody?.get('secret'), 'sec');
		assert.equal(capturedBody?.get('response'), 'tok');
		assert.equal(capturedBody?.get('remoteip'), '203.0.113.1');
	});

	it('propaga error-codes cuando siteverify rechaza el token', async () => {
		const rejectFetch: typeof fetch = async () =>
			new Response(JSON.stringify({ success: false, 'error-codes': ['invalid-input-response'] }), {
				status: 200
			});

		const res = await verifyTurnstileToken({
			secretKey: 'sec',
			token: 'bad-tok',
			fetchFn: rejectFetch
		});

		assert.equal(res.success, false);
		assert.deepEqual(res.errorCodes, ['invalid-input-response']);
	});

	it('falla cerrado ante error HTTP o de red', async () => {
		const httpFail: typeof fetch = async () => new Response('err', { status: 503 });
		const httpRes = await verifyTurnstileToken({
			secretKey: 'sec',
			token: 'tok',
			fetchFn: httpFail
		});
		assert.equal(httpRes.success, false);
		assert.deepEqual(httpRes.errorCodes, ['http-503']);

		const netFail: typeof fetch = async () => {
			throw new Error('offline');
		};
		const netRes = await verifyTurnstileToken({
			secretKey: 'sec',
			token: 'tok',
			fetchFn: netFail
		});
		assert.equal(netRes.success, false);
		assert.deepEqual(netRes.errorCodes, ['network-error']);
	});
});
