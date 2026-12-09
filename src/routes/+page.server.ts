import { fail, redirect } from '@sveltejs/kit';
import { getHoyArgentina } from '#lib/datetime.ts';
import { LOGIN_PATH } from '#lib/server/auth-guard.ts';
import { translateDbError } from '#lib/server/db-errors.ts';
import {
	comentarioVisitaSchema,
	extractFieldErrors,
	pedidoHerramientaCancelSchema,
	pedidoHerramientaCreateSchema
} from '#lib/server/schemas.ts';
import { getProximasVisitasConEquipo, type VisitaConEquipo } from '#lib/server/visitas.ts';
import {
	cancelarPedidoHerramienta,
	crearComentarioVisita,
	crearPedidoHerramienta,
	getCatalogoHerramientas,
	getComentariosPorCitas,
	getPedidosPorCitas,
	type ComentarioVisita,
	type EmpleadoCatalogoHerramienta,
	type PedidoHerramienta
} from '#lib/server/visitas-acciones.ts';
import type { Actions, PageServerLoad } from './$types';

export type InicioFlashOk = 'comentario' | 'pedido' | 'pedido_cancelado' | 'clave_actualizada';

function resolveFlashOk(searchParams: URLSearchParams): InicioFlashOk | null {
	const ok = searchParams.get('ok');
	if (ok === 'comentario' || ok === 'pedido' || ok === 'pedido_cancelado') {
		return ok;
	}
	if (searchParams.get('clave_actualizada') === '1') {
		return 'clave_actualizada';
	}
	return null;
}

function readFormString(formData: FormData, key: string): string {
	const value = formData.get(key);
	return typeof value === 'string' ? value : '';
}

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user || !locals.empleadoId) {
		redirect(303, LOGIN_PATH);
	}

	const now = new Date();
	const loadedAt = now.toISOString();
	const hoyArgentina = getHoyArgentina(now);
	const flashOk = resolveFlashOk(url.searchParams);

	try {
		const { proxima, siguientes } = await getProximasVisitasConEquipo(locals.supabase);

		if (!proxima) {
			return {
				proxima: null as VisitaConEquipo | null,
				siguientes: [] as VisitaConEquipo[],
				comentariosPorCita: {} as Record<string, ComentarioVisita[]>,
				pedidosPorCita: {} as Record<string, PedidoHerramienta[]>,
				catalogoHerramientas: [] as EmpleadoCatalogoHerramienta[],
				hoyArgentina,
				loadedAt,
				flashOk,
				errorMessage: null as string | null,
				accionesErrorMessage: null as string | null
			};
		}

		const citaIds = [proxima.cita_id, ...siguientes.map((visita) => visita.cita_id)];
		const [comentariosRes, pedidosRes, catalogoRes] = await Promise.allSettled([
			getComentariosPorCitas(locals.supabase, citaIds),
			getPedidosPorCitas(locals.supabase, citaIds),
			getCatalogoHerramientas(locals.supabase)
		]);

		const comentariosPorCita =
			comentariosRes.status === 'fulfilled'
				? comentariosRes.value
				: ({} as Record<string, ComentarioVisita[]>);
		const pedidosPorCita =
			pedidosRes.status === 'fulfilled'
				? pedidosRes.value
				: ({} as Record<string, PedidoHerramienta[]>);
		const catalogoHerramientas =
			catalogoRes.status === 'fulfilled'
				? catalogoRes.value
				: ([] as EmpleadoCatalogoHerramienta[]);

		const hasPartialError =
			comentariosRes.status === 'rejected' ||
			pedidosRes.status === 'rejected' ||
			catalogoRes.status === 'rejected';

		return {
			proxima,
			siguientes,
			comentariosPorCita,
			pedidosPorCita,
			catalogoHerramientas,
			hoyArgentina,
			loadedAt,
			flashOk,
			errorMessage: null as string | null,
			accionesErrorMessage: hasPartialError
				? 'No pudimos cargar algunos comentarios o pedidos de herramientas. Intentá recargar la página.'
				: (null as string | null)
		};
	} catch {
		return {
			proxima: null as VisitaConEquipo | null,
			siguientes: [] as VisitaConEquipo[],
			comentariosPorCita: {} as Record<string, ComentarioVisita[]>,
			pedidosPorCita: {} as Record<string, PedidoHerramienta[]>,
			catalogoHerramientas: [] as EmpleadoCatalogoHerramienta[],
			hoyArgentina,
			loadedAt,
			flashOk,
			errorMessage: 'No pudimos cargar tus visitas en este momento. Intentá recargar la página.',
			accionesErrorMessage: null as string | null
		};
	}
};

export const actions: Actions = {
	comentar: async ({ locals, request }) => {
		if (!locals.user || !locals.empleadoId) {
			redirect(303, LOGIN_PATH);
		}

		const formData = await request.formData();
		const citaId = readFormString(formData, 'cita_id');
		const comentario = readFormString(formData, 'comentario');
		const values = { cita_id: citaId, comentario };

		const parsed = comentarioVisitaSchema.safeParse(values);
		if (!parsed.success) {
			return fail(400, {
				action: 'comentar' as const,
				citaId,
				error: parsed.error.issues[0]?.message ?? 'Revisá el comentario antes de enviarlo.',
				fieldErrors: extractFieldErrors(parsed.error),
				values
			});
		}

		try {
			const result = await crearComentarioVisita(locals.supabase, locals.empleadoId, parsed.data);
			if (!result.ok) {
				return fail(result.status, {
					action: 'comentar' as const,
					citaId,
					error: result.error,
					fieldErrors: {} as Record<string, string[]>,
					values
				});
			}
		} catch (err) {
			return fail(500, {
				action: 'comentar' as const,
				citaId,
				error: translateDbError(err, 'comentario'),
				fieldErrors: {} as Record<string, string[]>,
				values
			});
		}

		redirect(303, '/?ok=comentario');
	},

	pedirHerramienta: async ({ locals, request }) => {
		if (!locals.user || !locals.empleadoId) {
			redirect(303, LOGIN_PATH);
		}

		const formData = await request.formData();
		const citaId = readFormString(formData, 'cita_id');
		const herramientaId = readFormString(formData, 'herramienta_id');
		const detalle = readFormString(formData, 'detalle');
		const values = {
			cita_id: citaId,
			herramienta_id: herramientaId,
			detalle
		};

		const parsed = pedidoHerramientaCreateSchema.safeParse(values);
		if (!parsed.success) {
			return fail(400, {
				action: 'pedirHerramienta' as const,
				citaId,
				error: parsed.error.issues[0]?.message ?? 'Revisá los datos del pedido de herramienta.',
				fieldErrors: extractFieldErrors(parsed.error),
				values
			});
		}

		try {
			const result = await crearPedidoHerramienta(locals.supabase, locals.empleadoId, parsed.data);
			if (!result.ok) {
				return fail(result.status, {
					action: 'pedirHerramienta' as const,
					citaId,
					error: result.error,
					fieldErrors: {} as Record<string, string[]>,
					values
				});
			}
		} catch (err) {
			return fail(500, {
				action: 'pedirHerramienta' as const,
				citaId,
				error: translateDbError(err, 'pedido_crear'),
				fieldErrors: {} as Record<string, string[]>,
				values
			});
		}

		redirect(303, '/?ok=pedido');
	},

	cancelarPedido: async ({ locals, request }) => {
		if (!locals.user || !locals.empleadoId) {
			redirect(303, LOGIN_PATH);
		}

		const formData = await request.formData();
		const pedidoId = readFormString(formData, 'pedido_id');
		const citaId = readFormString(formData, 'cita_id');

		const parsed = pedidoHerramientaCancelSchema.safeParse({ pedido_id: pedidoId });
		if (!parsed.success) {
			return fail(400, {
				action: 'cancelarPedido' as const,
				citaId,
				pedidoId,
				error: parsed.error.issues[0]?.message ?? 'El pedido indicado no es válido.',
				fieldErrors: extractFieldErrors(parsed.error)
			});
		}

		try {
			const result = await cancelarPedidoHerramienta(locals.supabase, parsed.data.pedido_id);
			if (!result.ok) {
				return fail(result.status, {
					action: 'cancelarPedido' as const,
					citaId,
					pedidoId,
					error: result.error,
					fieldErrors: {} as Record<string, string[]>
				});
			}
		} catch (err) {
			return fail(500, {
				action: 'cancelarPedido' as const,
				citaId,
				pedidoId,
				error: translateDbError(err, 'pedido_cancelar'),
				fieldErrors: {} as Record<string, string[]>
			});
		}

		redirect(303, '/?ok=pedido_cancelado');
	}
};
