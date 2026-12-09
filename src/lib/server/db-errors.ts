export type DbErrorContext = 'comentario' | 'pedido_crear' | 'pedido_cancelar' | 'lectura';

export type DbErrorHttpStatus = 400 | 403 | 409 | 500;

export type DbErrorLike = {
	code?: unknown;
	message?: unknown;
	details?: unknown;
	hint?: unknown;
};

/**
 * Extrae y normaliza el código SQLSTATE/PostgREST de un error de base de datos, si existe.
 */
export function extractDbErrorCode(error: unknown): string | null {
	if (!error || typeof error !== 'object') return null;
	const code = (error as DbErrorLike).code;
	if (typeof code !== 'string') return null;
	const normalized = code.trim().toUpperCase();
	return normalized.length > 0 ? normalized : null;
}

/**
 * Sugiere un código HTTP acorde al error de Postgres/PostgREST.
 */
export function getDbErrorStatus(error: unknown): DbErrorHttpStatus {
	const code = extractDbErrorCode(error);
	switch (code) {
		case 'P0001':
			return 409;
		case '42501':
			return 403;
		case '23514':
		case '23503':
		case '22P02':
			return 400;
		default:
			return 500;
	}
}

const FALLBACK_BY_CONTEXT: Record<DbErrorContext, string> = {
	comentario: 'No se pudo guardar el comentario. Intentá nuevamente.',
	pedido_crear: 'No se pudo registrar el pedido de herramienta. Intentá nuevamente.',
	pedido_cancelar: 'No se pudo cancelar el pedido. Intentá nuevamente.',
	lectura: 'No se pudieron cargar los datos en este momento. Intentá recargar la página.'
};

const RLS_DENIED_BY_CONTEXT: Record<DbErrorContext, string> = {
	comentario: 'Solo podés comentar visitas propias del día de hoy o anteriores.',
	pedido_crear: 'Solo podés pedir herramientas para visitas propias pendientes de hoy o futuras.',
	pedido_cancelar: 'Solo podés cancelar tus propios pedidos que sigan pendientes.',
	lectura: 'No tenés permiso para ver esta información.'
};

const CHECK_VIOLATION_BY_CONTEXT: Record<DbErrorContext, string> = {
	comentario: 'El comentario debe tener entre 1 y 500 caracteres.',
	pedido_crear: 'Elegí una herramienta del catálogo o escribí un detalle de hasta 200 caracteres.',
	pedido_cancelar: 'El estado del pedido no permite realizar la cancelación.',
	lectura: 'Los datos consultados no cumplen el formato esperado.'
};

const FOREIGN_KEY_BY_CONTEXT: Record<DbErrorContext, string> = {
	comentario: 'La visita indicada no existe o ya no está disponible.',
	pedido_crear: 'La visita o la herramienta seleccionada no existe o ya no está disponible.',
	pedido_cancelar: 'El pedido indicado no existe o ya no está disponible.',
	lectura: 'El registro consultado no existe.'
};

const INVALID_TEXT_BY_CONTEXT: Record<DbErrorContext, string> = {
	comentario: 'El identificador de la visita no es válido.',
	pedido_crear: 'El identificador de la visita o de la herramienta no es válido.',
	pedido_cancelar: 'El identificador del pedido no es válido.',
	lectura: 'El identificador indicado no es válido.'
};

/**
 * Traduce códigos de error de Postgres/PostgREST/RLS/triggers a mensajes claros y seguros
 * en español, sin filtrar detalles internos del esquema ni de la base de datos.
 */
export function translateDbError(error: unknown, context: DbErrorContext): string {
	const code = extractDbErrorCode(error);

	switch (code) {
		case 'P0001':
			return 'Ya alcanzaste el límite de 10 pedidos pendientes para esta visita. Cancelá alguno o esperá respuesta antes de pedir otra herramienta.';
		case '42501':
			return RLS_DENIED_BY_CONTEXT[context];
		case '23514':
			return CHECK_VIOLATION_BY_CONTEXT[context];
		case '23503':
			return FOREIGN_KEY_BY_CONTEXT[context];
		case '22P02':
			return INVALID_TEXT_BY_CONTEXT[context];
		default:
			return FALLBACK_BY_CONTEXT[context];
	}
}
