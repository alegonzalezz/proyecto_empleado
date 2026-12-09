import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	CHANGE_PASSWORD_PATH,
	LOGIN_PATH,
	LOGOUT_PATH,
	resolveAuthRedirect
} from '../src/lib/server/auth-guard.ts';
import {
	changePasswordSchema,
	extractFieldErrors,
	loginSchema,
	passwordSchema
} from '../src/lib/server/schemas.ts';

describe('Guard de autenticación de la app de empleados', () => {
	it('redirige a /login cualquier ruta privada sin sesión', () => {
		for (const pathname of ['/', '/herramientas', '/cuenta', CHANGE_PASSWORD_PATH]) {
			assert.equal(
				resolveAuthRedirect({
					pathname,
					method: 'GET',
					isAuthenticated: false,
					mustChangePassword: false
				}),
				LOGIN_PATH
			);
		}
	});

	it('permite /login y /logout sin sesión', () => {
		assert.equal(
			resolveAuthRedirect({
				pathname: LOGIN_PATH,
				method: 'GET',
				isAuthenticated: false,
				mustChangePassword: false
			}),
			null
		);
		assert.equal(
			resolveAuthRedirect({
				pathname: LOGIN_PATH,
				method: 'POST',
				isAuthenticated: false,
				mustChangePassword: false
			}),
			null
		);
		assert.equal(
			resolveAuthRedirect({
				pathname: LOGOUT_PATH,
				method: 'POST',
				isAuthenticated: false,
				mustChangePassword: false
			}),
			null
		);
	});

	it('obliga a cambiar la contraseña mientras mustChangePassword sea true', () => {
		for (const pathname of ['/', '/herramientas', '/cuenta', LOGIN_PATH]) {
			assert.equal(
				resolveAuthRedirect({
					pathname,
					method: 'GET',
					isAuthenticated: true,
					mustChangePassword: true
				}),
				CHANGE_PASSWORD_PATH
			);
		}

		assert.equal(
			resolveAuthRedirect({
				pathname: CHANGE_PASSWORD_PATH,
				method: 'GET',
				isAuthenticated: true,
				mustChangePassword: true
			}),
			null
		);
		assert.equal(
			resolveAuthRedirect({
				pathname: CHANGE_PASSWORD_PATH,
				method: 'POST',
				isAuthenticated: true,
				mustChangePassword: true
			}),
			null
		);
		assert.equal(
			resolveAuthRedirect({
				pathname: LOGOUT_PATH,
				method: 'POST',
				isAuthenticated: true,
				mustChangePassword: true
			}),
			null
		);
	});

	it('redirige GET /login al inicio cuando ya hay sesión activa y permite rutas privadas', () => {
		assert.equal(
			resolveAuthRedirect({
				pathname: LOGIN_PATH,
				method: 'GET',
				isAuthenticated: true,
				mustChangePassword: false
			}),
			'/'
		);
		assert.equal(
			resolveAuthRedirect({
				pathname: LOGIN_PATH,
				method: 'get',
				isAuthenticated: true,
				mustChangePassword: false
			}),
			'/'
		);
		for (const pathname of ['/', '/herramientas', '/cuenta', CHANGE_PASSWORD_PATH, LOGOUT_PATH]) {
			assert.equal(
				resolveAuthRedirect({
					pathname,
					method: 'GET',
					isAuthenticated: true,
					mustChangePassword: false
				}),
				null
			);
		}
	});
});

describe('Validación de schemas de autenticación', () => {
	it('normaliza email en login y rechaza campos vacíos o inválidos', () => {
		const ok = loginSchema.safeParse({ email: '  EMPLEADO@Empresa.COM ', password: 'secret' });
		assert.equal(ok.success, true);
		if (ok.success) assert.equal(ok.data.email, 'empleado@empresa.com');

		const invalidEmail = loginSchema.safeParse({ email: 'malo', password: 'x' });
		assert.equal(invalidEmail.success, false);
		if (!invalidEmail.success) {
			const errors = extractFieldErrors(invalidEmail.error);
			assert.ok(errors.email?.includes('Ingresá un email válido.'));
		}

		const emptyPassword = loginSchema.safeParse({ email: 'a@b.com', password: '' });
		assert.equal(emptyPassword.success, false);
		if (!emptyPassword.success) {
			const errors = extractFieldErrors(emptyPassword.error);
			assert.ok(errors.password?.includes('Ingresá tu contraseña.'));
		}
	});

	it('valida complejidad y largo mínimo/máximo de contraseña', () => {
		assert.equal(passwordSchema.safeParse('Empleado2026').success, true);
		assert.equal(passwordSchema.safeParse('abc1234').success, false);
		assert.equal(passwordSchema.safeParse('sololetras').success, false);
		assert.equal(passwordSchema.safeParse('12345678').success, false);
		assert.equal(passwordSchema.safeParse(`${'a'.repeat(72)}1`).success, false);
	});

	it('exige coincidencia, complejidad y que la nueva clave difiera de la actual', () => {
		assert.equal(
			changePasswordSchema.safeParse({
				current_password: 'Empleado123!',
				new_password: 'NuevaClave2026!',
				confirm_password: 'NuevaClave2026!'
			}).success,
			true
		);

		const sameAsCurrent = changePasswordSchema.safeParse({
			current_password: 'Empleado123!',
			new_password: 'Empleado123!',
			confirm_password: 'Empleado123!'
		});
		assert.equal(sameAsCurrent.success, false);
		if (!sameAsCurrent.success) {
			const errors = extractFieldErrors(sameAsCurrent.error);
			assert.ok(
				errors.new_password?.includes('La nueva contraseña debe ser diferente a la actual.')
			);
		}

		const mismatch = changePasswordSchema.safeParse({
			current_password: 'Empleado123!',
			new_password: 'NuevaClave2026!',
			confirm_password: 'OtraClave2026!'
		});
		assert.equal(mismatch.success, false);
		if (!mismatch.success) {
			const errors = extractFieldErrors(mismatch.error);
			assert.ok(errors.confirm_password?.includes('Las contraseñas nuevas no coinciden.'));
		}
	});
});
