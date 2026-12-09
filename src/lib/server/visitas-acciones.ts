import type {
	CitaComentarioEmpleado,
	EmpleadoCatalogoHerramienta,
	EstadoPedidoHerramienta,
	PedidoHerramienta
} from './database.types.ts';
import {
	extractDbErrorCode,
	getDbErrorStatus,
	translateDbError,
	type DbErrorHttpStatus
} from './db-errors.ts';
import type { ComentarioVisitaInput, PedidoHerramientaCreateInput } from './schemas.ts';
import type { SupabaseEmpleadoClient } from './supabase.ts';

export type ComentarioVisita = CitaComentarioEmpleado;
export type { EmpleadoCatalogoHerramienta, EstadoPedidoHerramienta, PedidoHerramienta };

export type AccionVisitaResult =
	{ ok: true } | { ok: false; error: string; status: DbErrorHttpStatus; code: string | null };

const MAX_COMENTARIOS_POR_CARGA = 100;
const MAX_PEDIDOS_POR_CARGA = 100;

function deduplicateIds(citaIds: readonly string[]): string[] {
	return Array.from(new Set(citaIds.filter((id) => id.length > 0)));
}

/**
 * Carga los comentarios propios del empleado para las citas indicadas,
 * agrupados por `cita_id` y ordenados del más reciente al más antiguo (`created_at desc`).
 */
export async function getComentariosPorCitas(
	supabase: SupabaseEmpleadoClient,
	citaIds: readonly string[]
): Promise<Record<string, ComentarioVisita[]>> {
	const uniqueIds = deduplicateIds(citaIds);
	if (uniqueIds.length === 0) {
		return {};
	}

	const { data, error } = await supabase
		.from('cita_comentarios_empleado')
		.select('id, cita_id, empleado_id, comentario, created_at')
		.in('cita_id', uniqueIds)
		.order('created_at', { ascending: false })
		.limit(MAX_COMENTARIOS_POR_CARGA);

	if (error) {
		throw new Error(translateDbError(error, 'lectura'));
	}

	const agrupados: Record<string, ComentarioVisita[]> = {};
	for (const row of data ?? []) {
		const lista = agrupados[row.cita_id] ?? [];
		lista.push(row);
		agrupados[row.cita_id] = lista;
	}

	return agrupados;
}

/**
 * Registra un comentario inmutable del empleado sobre una visita propia de hoy o pasada.
 */
export async function crearComentarioVisita(
	supabase: SupabaseEmpleadoClient,
	empleadoId: string,
	input: ComentarioVisitaInput
): Promise<AccionVisitaResult> {
	const { error } = await supabase.from('cita_comentarios_empleado').insert({
		cita_id: input.cita_id,
		empleado_id: empleadoId,
		comentario: input.comentario
	});

	if (error) {
		return {
			ok: false,
			error: translateDbError(error, 'comentario'),
			status: getDbErrorStatus(error),
			code: extractDbErrorCode(error)
		};
	}

	return { ok: true };
}

/**
 * Obtiene el catálogo de herramientas activas disponible para pedir (`empleado_catalogo_herramientas`).
 */
export async function getCatalogoHerramientas(
	supabase: SupabaseEmpleadoClient
): Promise<EmpleadoCatalogoHerramienta[]> {
	const { data, error } = await supabase.rpc('empleado_catalogo_herramientas');

	if (error) {
		throw new Error(translateDbError(error, 'lectura'));
	}

	return data ?? [];
}

/**
 * Carga los pedidos de herramientas propios del empleado para las citas indicadas,
 * agrupados por `cita_id` y ordenados del más reciente al más antiguo (`created_at desc`).
 */
export async function getPedidosPorCitas(
	supabase: SupabaseEmpleadoClient,
	citaIds: readonly string[]
): Promise<Record<string, PedidoHerramienta[]>> {
	const uniqueIds = deduplicateIds(citaIds);
	if (uniqueIds.length === 0) {
		return {};
	}

	const { data, error } = await supabase
		.from('pedidos_herramientas')
		.select(
			'id, cita_id, empleado_id, herramienta_id, detalle, estado, comentario_respuesta, created_at, updated_at'
		)
		.in('cita_id', uniqueIds)
		.order('created_at', { ascending: false })
		.limit(MAX_PEDIDOS_POR_CARGA);

	if (error) {
		throw new Error(translateDbError(error, 'lectura'));
	}

	const agrupados: Record<string, PedidoHerramienta[]> = {};
	for (const row of data ?? []) {
		const lista = agrupados[row.cita_id] ?? [];
		lista.push(row);
		agrupados[row.cita_id] = lista;
	}

	return agrupados;
}

/**
 * Registra un pedido de herramienta para una visita propia pendiente de hoy o futura.
 */
export async function crearPedidoHerramienta(
	supabase: SupabaseEmpleadoClient,
	empleadoId: string,
	input: PedidoHerramientaCreateInput
): Promise<AccionVisitaResult> {
	const { error } = await supabase.from('pedidos_herramientas').insert({
		cita_id: input.cita_id,
		empleado_id: empleadoId,
		herramienta_id: input.herramienta_id,
		detalle: input.detalle
	});

	if (error) {
		return {
			ok: false,
			error: translateDbError(error, 'pedido_crear'),
			status: getDbErrorStatus(error),
			code: extractDbErrorCode(error)
		};
	}

	return { ok: true };
}

/**
 * Cancela un pedido propio que todavía esté en estado `pendiente`.
 * Verifica que efectivamente se haya actualizado una fila.
 */
export async function cancelarPedidoHerramienta(
	supabase: SupabaseEmpleadoClient,
	pedidoId: string
): Promise<AccionVisitaResult> {
	const { data, error } = await supabase
		.from('pedidos_herramientas')
		.update({ estado: 'cancelada' })
		.eq('id', pedidoId)
		.eq('estado', 'pendiente')
		.select('id')
		.maybeSingle();

	if (error) {
		return {
			ok: false,
			error: translateDbError(error, 'pedido_cancelar'),
			status: getDbErrorStatus(error),
			code: extractDbErrorCode(error)
		};
	}

	if (!data) {
		return {
			ok: false,
			error: 'El pedido ya no está pendiente y no se puede cancelar.',
			status: 409,
			code: null
		};
	}

	return { ok: true };
}
