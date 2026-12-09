export const LOGIN_PATH = '/login';
export const LOGOUT_PATH = '/logout';
export const CHANGE_PASSWORD_PATH = '/cambiar-contrasena';

export interface AuthGuardInput {
	pathname: string;
	method: string;
	isAuthenticated: boolean;
	mustChangePassword: boolean;
}

/**
 * Decide si una request debe ser redirigida por el guard de autenticación.
 * Devuelve la ruta destino o `null` si puede continuar.
 */
export function resolveAuthRedirect(input: AuthGuardInput): string | null {
	const { pathname, method, isAuthenticated, mustChangePassword } = input;
	const isLoginRoute = pathname === LOGIN_PATH;
	const isLogoutRoute = pathname === LOGOUT_PATH;
	const isChangePasswordRoute = pathname === CHANGE_PASSWORD_PATH;

	if (!isAuthenticated) {
		if (isLoginRoute || isLogoutRoute) {
			return null;
		}
		return LOGIN_PATH;
	}

	if (mustChangePassword) {
		if (isChangePasswordRoute || isLogoutRoute) {
			return null;
		}
		return CHANGE_PASSWORD_PATH;
	}

	if (isLoginRoute && method.toUpperCase() === 'GET') {
		return '/';
	}

	return null;
}
