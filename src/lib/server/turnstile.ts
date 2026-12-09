const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export interface VerifyTurnstileParams {
	secretKey: string;
	token: string;
	remoteIp?: string | null;
	fetchFn?: typeof fetch;
}

export interface VerifyTurnstileResult {
	success: boolean;
	errorCodes?: string[];
}

/**
 * Valida un token de Cloudflare Turnstile contra el endpoint oficial siteverify.
 * Falla cerrado (success: false) ante tokens vacíos, errores HTTP o de red.
 */
export async function verifyTurnstileToken({
	secretKey,
	token,
	remoteIp,
	fetchFn = fetch
}: VerifyTurnstileParams): Promise<VerifyTurnstileResult> {
	const cleanSecret = secretKey.trim();
	const cleanToken = token.trim();

	if (!cleanSecret || !cleanToken) {
		return { success: false, errorCodes: ['missing-input'] };
	}

	const body = new URLSearchParams({
		secret: cleanSecret,
		response: cleanToken
	});

	if (remoteIp && remoteIp.trim().length > 0) {
		body.set('remoteip', remoteIp.trim());
	}

	try {
		const res = await fetchFn(TURNSTILE_VERIFY_URL, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded'
			},
			body
		});

		if (!res.ok) {
			return { success: false, errorCodes: [`http-${res.status}`] };
		}

		const data = (await res.json()) as {
			success?: boolean;
			'error-codes'?: string[];
		};

		return {
			success: data.success === true,
			errorCodes: Array.isArray(data['error-codes']) ? data['error-codes'] : undefined
		};
	} catch {
		return { success: false, errorCodes: ['network-error'] };
	}
}
