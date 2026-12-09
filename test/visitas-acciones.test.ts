import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
	CitaComentarioEmpleado,
	EmpleadoCatalogoHerramienta,
	PedidoHerramienta
} from '../src/lib/server/database.types.ts';
import {
	extractDbErrorCode,
	getDbErrorStatus,
	translateDbError,
	type DbErrorContext
} from '../src/lib/server/db-errors.ts';
import {
	comentarioVisitaSchema,
	extractFieldErrors,
	pedidoHerramientaCancelSchema,
	pedidoHerramientaCreateSchema
} from '../src/lib/server/schemas.ts';
import type { SupabaseEmpleadoClient } from '../src/lib/server/supabase.ts';
import {
	cancelarPedidoHerramienta,
	crearComentarioVisita,
	crearPedidoHerramienta,
	getCatalogoHerramientas,
	getComentariosPorCitas,
	getPedidosPorCitas
} from '../src/lib/server/visitas-acciones.ts';

const UUID_CITA = '11111111-1111-4111-8111-111111111111';
const UUID_CITA_2 = '22222222-2222-4222-8222-222222222222';
const UUID_EMPLEADO = '33333333-3333-4333-8333-333333333333';
const UUID_HERRAMIENTA = '44444444-4444-4444-8444-444444444444';
const UUID_PEDIDO = '55555555-5555-4555-8555-555555555555';

describe('Schemas Zod de Fase 5 (comentarios y pedidos de herramientas)', () => {
	describe('comentarioVisitaSchema', () => {
		it('acepta comentario válido y recorta espacios', () => {
			const res = comentarioVisitaSchema.safeParse({
				cita_id: `  ${UUID_CITA}  `,
				comentario: '  Se realizó limpieza profunda en palier y escaleras.  '
			});
			assert.equal(res.success, true);
			if (res.success) {
				assert.equal(res.data.cita_id, UUID_CITA);
				assert.equal(res.data.comentario, 'Se realizó limpieza profunda en palier y escaleras.');
			}
		});

		it('acepta comentario exacto de 1 y 500 caracteres', () => {
			assert.equal(
				comentarioVisitaSchema.safeParse({ cita_id: UUID_CITA, comentario: 'a' }).success,
				true
			);
			assert.equal(
				comentarioVisitaSchema.safeParse({
					cita_id: UUID_CITA,
					comentario: 'x'.repeat(500)
				}).success,
				true
			);
		});

		it('rechaza comentario vacío, solo espacios, >500 caracteres o cita_id inválido', () => {
			const vacio = comentarioVisitaSchema.safeParse({
				cita_id: UUID_CITA,
				comentario: '   \n\t  '
			});
			assert.equal(vacio.success, false);
			if (!vacio.success) {
				assert.match(extractFieldErrors(vacio.error).comentario?.[0] ?? '', /comentario/i);
			}

			const largo = comentarioVisitaSchema.safeParse({
				cita_id: UUID_CITA,
				comentario: 'x'.repeat(501)
			});
			assert.equal(largo.success, false);
			if (!largo.success) {
				assert.match(extractFieldErrors(largo.error).comentario?.[0] ?? '', /500/);
			}

			const citaInvalida = comentarioVisitaSchema.safeParse({
				cita_id: 'no-es-uuid',
				comentario: 'Todo listo'
			});
			assert.equal(citaInvalida.success, false);
			if (!citaInvalida.success) {
				assert.match(extractFieldErrors(citaInvalida.error).cita_id?.[0] ?? '', /inválido/i);
			}
		});
	});

	describe('pedidoHerramientaCreateSchema', () => {
		it('acepta solo herramienta_id y normaliza detalle vacío a null', () => {
			const res = pedidoHerramientaCreateSchema.safeParse({
				cita_id: UUID_CITA,
				herramienta_id: ` ${UUID_HERRAMIENTA} `,
				detalle: '   '
			});
			assert.equal(res.success, true);
			if (res.success) {
				assert.deepEqual(res.data, {
					cita_id: UUID_CITA,
					herramienta_id: UUID_HERRAMIENTA,
					detalle: null
				});
			}
		});

		it('acepta solo detalle libre y normaliza herramienta_id vacío/undefined a null', () => {
			const resEmpty = pedidoHerramientaCreateSchema.safeParse({
				cita_id: UUID_CITA,
				herramienta_id: '',
				detalle: '  Escalera plegable de 3 metros  '
			});
			assert.equal(resEmpty.success, true);
			if (resEmpty.success) {
				assert.deepEqual(resEmpty.data, {
					cita_id: UUID_CITA,
					herramienta_id: null,
					detalle: 'Escalera plegable de 3 metros'
				});
			}

			const resUndefined = pedidoHerramientaCreateSchema.safeParse({
				cita_id: UUID_CITA,
				detalle: 'Guantes aislantes'
			});
			assert.equal(resUndefined.success, true);
			if (resUndefined.success) {
				assert.equal(resUndefined.data.herramienta_id, null);
				assert.equal(resUndefined.data.detalle, 'Guantes aislantes');
			}
		});

		it('acepta herramienta_id y detalle juntos hasta 200 caracteres', () => {
			const detalle200 = 'd'.repeat(200);
			const res = pedidoHerramientaCreateSchema.safeParse({
				cita_id: UUID_CITA,
				herramienta_id: UUID_HERRAMIENTA,
				detalle: detalle200
			});
			assert.equal(res.success, true);
			if (res.success) {
				assert.equal(res.data.herramienta_id, UUID_HERRAMIENTA);
				assert.equal(res.data.detalle, detalle200);
			}
		});

		it('exige al menos herramienta_id o detalle mediante superRefine', () => {
			const res = pedidoHerramientaCreateSchema.safeParse({
				cita_id: UUID_CITA,
				herramienta_id: '  ',
				detalle: '   '
			});
			assert.equal(res.success, false);
			if (!res.success) {
				const errors = extractFieldErrors(res.error);
				assert.match(errors._form?.[0] ?? '', /catálogo|detalle/i);
			}
		});

		it('rechaza herramienta_id inválido, detalle > 200 chars y cita_id inválido', () => {
			const badTool = pedidoHerramientaCreateSchema.safeParse({
				cita_id: UUID_CITA,
				herramienta_id: 'herramienta-mala',
				detalle: 'Mecha de 8mm'
			});
			assert.equal(badTool.success, false);
			if (!badTool.success) {
				assert.match(extractFieldErrors(badTool.error).herramienta_id?.[0] ?? '', /válida/i);
			}

			const longDetail = pedidoHerramientaCreateSchema.safeParse({
				cita_id: UUID_CITA,
				herramienta_id: '',
				detalle: 'a'.repeat(201)
			});
			assert.equal(longDetail.success, false);
			if (!longDetail.success) {
				assert.match(extractFieldErrors(longDetail.error).detalle?.[0] ?? '', /200/);
			}

			const badCita = pedidoHerramientaCreateSchema.safeParse({
				cita_id: 'bad-id',
				herramienta_id: UUID_HERRAMIENTA,
				detalle: ''
			});
			assert.equal(badCita.success, false);
			if (!badCita.success) {
				assert.match(extractFieldErrors(badCita.error).cita_id?.[0] ?? '', /inválido/i);
			}
		});
	});

	describe('pedidoHerramientaCancelSchema', () => {
		it('acepta UUID válido y rechaza valores inválidos', () => {
			const ok = pedidoHerramientaCancelSchema.safeParse({ pedido_id: ` ${UUID_PEDIDO} ` });
			assert.equal(ok.success, true);
			if (ok.success) {
				assert.equal(ok.data.pedido_id, UUID_PEDIDO);
			}

			const fail = pedidoHerramientaCancelSchema.safeParse({ pedido_id: '1234' });
			assert.equal(fail.success, false);
			if (!fail.success) {
				assert.match(extractFieldErrors(fail.error).pedido_id?.[0] ?? '', /inválido/i);
			}
		});
	});
});

describe('Traducción de errores Postgres/RLS/trigger (translateDbError)', () => {
	it('extrae y normaliza códigos de error y mapea estados HTTP', () => {
		assert.equal(extractDbErrorCode({ code: 'p0001' }), 'P0001');
		assert.equal(extractDbErrorCode({ code: ' 22p02 ' }), '22P02');
		assert.equal(extractDbErrorCode(null), null);
		assert.equal(extractDbErrorCode('err'), null);

		assert.equal(getDbErrorStatus({ code: 'P0001' }), 409);
		assert.equal(getDbErrorStatus({ code: '42501' }), 403);
		assert.equal(getDbErrorStatus({ code: '23514' }), 400);
		assert.equal(getDbErrorStatus({ code: '23503' }), 400);
		assert.equal(getDbErrorStatus({ code: '22P02' }), 400);
		assert.equal(getDbErrorStatus({ code: 'XX000' }), 500);
		assert.equal(getDbErrorStatus(new Error('boom')), 500);
	});

	it('traduce P0001 al límite de 10 pedidos pendientes en español', () => {
		const msg = translateDbError(
			{ code: 'P0001', message: 'raw postgres trigger detail' },
			'pedido_crear'
		);
		assert.match(msg, /10 pedidos pendientes/i);
		assert.equal(msg.includes('raw postgres'), false);

		// También con código en minúscula
		assert.equal(translateDbError({ code: 'p0001' }, 'pedido_crear'), msg);
	});

	it('traduce 42501 según cada contexto RLS', () => {
		const msgComentario = translateDbError({ code: '42501' }, 'comentario');
		const msgPedidoCrear = translateDbError({ code: '42501' }, 'pedido_crear');
		const msgPedidoCancelar = translateDbError({ code: '42501' }, 'pedido_cancelar');
		const msgLectura = translateDbError({ code: '42501' }, 'lectura');

		assert.match(msgComentario, /hoy o anteriores/i);
		assert.match(msgPedidoCrear, /pendientes de hoy o futuras/i);
		assert.match(msgPedidoCancelar, /propios pedidos.*pendientes/i);
		assert.match(msgLectura, /permiso/i);
	});

	it('traduce 23514, 23503 y 22P02 a mensajes claros en español', () => {
		assert.match(translateDbError({ code: '23514' }, 'comentario'), /1 y 500 caracteres/i);
		assert.match(translateDbError({ code: '23514' }, 'pedido_crear'), /200 caracteres/i);
		assert.match(translateDbError({ code: '23514' }, 'pedido_cancelar'), /estado del pedido/i);

		assert.match(translateDbError({ code: '23503' }, 'comentario'), /visita.*no existe/i);
		assert.match(
			translateDbError({ code: '23503' }, 'pedido_crear'),
			/visita o la herramienta.*no existe/i
		);
		assert.match(translateDbError({ code: '23503' }, 'pedido_cancelar'), /pedido.*no existe/i);

		assert.match(translateDbError({ code: '22P02' }, 'comentario'), /identificador/i);
		assert.match(translateDbError({ code: '22p02' }, 'pedido_crear'), /identificador/i);
		assert.match(translateDbError({ code: '22P02' }, 'pedido_cancelar'), /identificador/i);
		assert.match(translateDbError({ code: '22P02' }, 'lectura'), /identificador/i);
	});

	it('usa fallback genérico seguro sin filtrar detalles internos', () => {
		const contextos: DbErrorContext[] = [
			'comentario',
			'pedido_crear',
			'pedido_cancelar',
			'lectura'
		];
		const rawError = {
			code: '42P01',
			message: 'relation "public.pedidos_herramientas" does not exist',
			details: 'secret internal detail'
		};

		for (const ctx of contextos) {
			const msg = translateDbError(rawError, ctx);
			assert.equal(msg.length > 0, true);
			assert.equal(msg.includes('pedidos_herramientas'), false);
			assert.equal(msg.includes('secret'), false);
		}

		assert.match(translateDbError(null, 'comentario'), /No se pudo guardar el comentario/i);
		assert.match(translateDbError(undefined, 'pedido_crear'), /No se pudo registrar el pedido/i);
		assert.match(translateDbError('error', 'pedido_cancelar'), /No se pudo cancelar el pedido/i);
		assert.match(translateDbError(new Error('timeout'), 'lectura'), /No se pudieron cargar/i);
	});
});

type RecordedCall = {
	op: string;
	args: unknown[];
};

function createQueryMock(response: { data?: unknown; error?: unknown }, calls: RecordedCall[]) {
	const chain = {
		select: (...args: unknown[]) => {
			calls.push({ op: 'select', args });
			return chain;
		},
		insert: (...args: unknown[]) => {
			calls.push({ op: 'insert', args });
			return Promise.resolve({ data: response.data ?? null, error: response.error ?? null });
		},
		update: (...args: unknown[]) => {
			calls.push({ op: 'update', args });
			return chain;
		},
		in: (...args: unknown[]) => {
			calls.push({ op: 'in', args });
			return chain;
		},
		eq: (...args: unknown[]) => {
			calls.push({ op: 'eq', args });
			return chain;
		},
		order: (...args: unknown[]) => {
			calls.push({ op: 'order', args });
			return chain;
		},
		limit: (...args: unknown[]) => {
			calls.push({ op: 'limit', args });
			return Promise.resolve({ data: response.data ?? null, error: response.error ?? null });
		},
		maybeSingle: () => {
			calls.push({ op: 'maybeSingle', args: [] });
			return Promise.resolve({ data: response.data ?? null, error: response.error ?? null });
		}
	};

	return chain;
}

function createFakeSupabase(options: {
	fromResponse?: { data?: unknown; error?: unknown };
	rpcResponse?: { data?: unknown; error?: unknown };
}): { client: SupabaseEmpleadoClient; calls: RecordedCall[] } {
	const calls: RecordedCall[] = [];
	const client = {
		from: (table: string) => {
			calls.push({ op: 'from', args: [table] });
			return createQueryMock(options.fromResponse ?? { data: null, error: null }, calls);
		},
		rpc: (fn: string, args?: Record<string, unknown>) => {
			calls.push({ op: 'rpc', args: args ? [fn, args] : [fn] });
			return Promise.resolve({
				data: options.rpcResponse?.data ?? null,
				error: options.rpcResponse?.error ?? null
			});
		}
	} as unknown as SupabaseEmpleadoClient;

	return { client, calls };
}

describe('Capa de datos de comentarios y pedidos de herramientas (visitas-acciones)', () => {
	it('getComentariosPorCitas evita consultar si citaIds está vacío', async () => {
		const { client, calls } = createFakeSupabase({});
		const res = await getComentariosPorCitas(client, []);
		assert.deepEqual(res, {});
		assert.deepEqual(calls, []);
	});

	it('getComentariosPorCitas agrupa por cita_id ordenando por created_at desc y deduplica IDs', async () => {
		const rows: CitaComentarioEmpleado[] = [
			{
				id: 'com-2',
				cita_id: UUID_CITA,
				empleado_id: UUID_EMPLEADO,
				comentario: 'Segundo comentario',
				created_at: '2026-12-09T14:00:00Z'
			},
			{
				id: 'com-1',
				cita_id: UUID_CITA,
				empleado_id: UUID_EMPLEADO,
				comentario: 'Primer comentario',
				created_at: '2026-12-09T12:00:00Z'
			},
			{
				id: 'com-3',
				cita_id: UUID_CITA_2,
				empleado_id: UUID_EMPLEADO,
				comentario: 'Otro día',
				created_at: '2026-12-08T10:00:00Z'
			}
		];

		const { client, calls } = createFakeSupabase({ fromResponse: { data: rows, error: null } });
		const res = await getComentariosPorCitas(client, [UUID_CITA, UUID_CITA, UUID_CITA_2]);

		assert.deepEqual(calls[0], { op: 'from', args: ['cita_comentarios_empleado'] });
		assert.deepEqual(calls[2], { op: 'in', args: ['cita_id', [UUID_CITA, UUID_CITA_2]] });
		assert.deepEqual(calls[3], { op: 'order', args: ['created_at', { ascending: false }] });
		assert.deepEqual(calls[4], { op: 'limit', args: [100] });
		assert.equal(res[UUID_CITA]?.length, 2);
		assert.equal(res[UUID_CITA]?.[0]?.id, 'com-2');
		assert.equal(res[UUID_CITA_2]?.length, 1);
	});

	it('getComentariosPorCitas lanza error traducido si falla la consulta', async () => {
		const { client } = createFakeSupabase({
			fromResponse: { data: null, error: { code: '42501', message: 'rls' } }
		});
		await assert.rejects(() => getComentariosPorCitas(client, [UUID_CITA]), /No tenés permiso/i);
	});

	it('crearComentarioVisita inserta correctamente y traduce errores de RLS/check', async () => {
		const okMock = createFakeSupabase({ fromResponse: { error: null } });
		const okRes = await crearComentarioVisita(okMock.client, UUID_EMPLEADO, {
			cita_id: UUID_CITA,
			comentario: 'Trabajo finalizado'
		});
		assert.deepEqual(okRes, { ok: true });
		assert.deepEqual(okMock.calls, [
			{ op: 'from', args: ['cita_comentarios_empleado'] },
			{
				op: 'insert',
				args: [
					{
						cita_id: UUID_CITA,
						empleado_id: UUID_EMPLEADO,
						comentario: 'Trabajo finalizado'
					}
				]
			}
		]);

		const rlsMock = createFakeSupabase({
			fromResponse: { error: { code: '42501', message: 'new row violates row-level security' } }
		});
		const rlsRes = await crearComentarioVisita(rlsMock.client, UUID_EMPLEADO, {
			cita_id: UUID_CITA,
			comentario: 'Intento en visita futura'
		});
		assert.equal(rlsRes.ok, false);
		if (!rlsRes.ok) {
			assert.equal(rlsRes.status, 403);
			assert.equal(rlsRes.code, '42501');
			assert.match(rlsRes.error, /hoy o anteriores/i);
		}
	});

	it('getCatalogoHerramientas consulta la RPC empleado_catalogo_herramientas', async () => {
		const catalogo: EmpleadoCatalogoHerramienta[] = [
			{ herramienta_id: UUID_HERRAMIENTA, nombre: 'Amoladora', categoria: 'Eléctricas' }
		];
		const { client, calls } = createFakeSupabase({ rpcResponse: { data: catalogo, error: null } });
		const res = await getCatalogoHerramientas(client);

		assert.deepEqual(calls, [{ op: 'rpc', args: ['empleado_catalogo_herramientas'] }]);
		assert.deepEqual(res, catalogo);

		const emptyMock = createFakeSupabase({ rpcResponse: { data: null, error: null } });
		assert.deepEqual(await getCatalogoHerramientas(emptyMock.client), []);

		const errMock = createFakeSupabase({
			rpcResponse: { data: null, error: { code: '50000', message: 'internal' } }
		});
		await assert.rejects(() => getCatalogoHerramientas(errMock.client), /No se pudieron cargar/i);
	});

	it('getPedidosPorCitas agrupa por cita_id ordenados por created_at desc y maneja lista vacía', async () => {
		const emptyMock = createFakeSupabase({});
		assert.deepEqual(await getPedidosPorCitas(emptyMock.client, []), {});
		assert.deepEqual(emptyMock.calls, []);

		const pedidos: PedidoHerramienta[] = [
			{
				id: UUID_PEDIDO,
				cita_id: UUID_CITA,
				empleado_id: UUID_EMPLEADO,
				herramienta_id: UUID_HERRAMIENTA,
				detalle: 'Con disco de corte',
				estado: 'pendiente',
				comentario_respuesta: null,
				created_at: '2026-12-09T15:00:00Z',
				updated_at: '2026-12-09T15:00:00Z'
			}
		];

		const { client, calls } = createFakeSupabase({ fromResponse: { data: pedidos, error: null } });
		const res = await getPedidosPorCitas(client, [UUID_CITA]);
		assert.deepEqual(calls[0], { op: 'from', args: ['pedidos_herramientas'] });
		assert.deepEqual(calls[2], { op: 'in', args: ['cita_id', [UUID_CITA]] });
		assert.deepEqual(calls[3], { op: 'order', args: ['created_at', { ascending: false }] });
		assert.deepEqual(calls[4], { op: 'limit', args: [100] });
		assert.deepEqual(res[UUID_CITA], pedidos);

		const failMock = createFakeSupabase({
			fromResponse: { data: null, error: { code: '22P02', message: 'invalid uuid' } }
		});
		await assert.rejects(() => getPedidosPorCitas(failMock.client, [UUID_CITA]), /identificador/i);
	});

	it('crearPedidoHerramienta inserta el pedido y traduce P0001 (tope 10) y 42501 (RLS)', async () => {
		const okMock = createFakeSupabase({ fromResponse: { error: null } });
		const okRes = await crearPedidoHerramienta(okMock.client, UUID_EMPLEADO, {
			cita_id: UUID_CITA,
			herramienta_id: UUID_HERRAMIENTA,
			detalle: 'Con batería extra'
		});
		assert.deepEqual(okRes, { ok: true });
		assert.deepEqual(okMock.calls, [
			{ op: 'from', args: ['pedidos_herramientas'] },
			{
				op: 'insert',
				args: [
					{
						cita_id: UUID_CITA,
						empleado_id: UUID_EMPLEADO,
						herramienta_id: UUID_HERRAMIENTA,
						detalle: 'Con batería extra'
					}
				]
			}
		]);

		const limitMock = createFakeSupabase({
			fromResponse: { error: { code: 'P0001', message: 'max 10 pending' } }
		});
		const limitRes = await crearPedidoHerramienta(limitMock.client, UUID_EMPLEADO, {
			cita_id: UUID_CITA,
			herramienta_id: null,
			detalle: 'Cinta aisladora'
		});
		assert.equal(limitRes.ok, false);
		if (!limitRes.ok) {
			assert.equal(limitRes.status, 409);
			assert.equal(limitRes.code, 'P0001');
			assert.match(limitRes.error, /10 pedidos pendientes/i);
		}

		const rlsMock = createFakeSupabase({
			fromResponse: { error: { code: '42501', message: 'rls violation' } }
		});
		const rlsRes = await crearPedidoHerramienta(rlsMock.client, UUID_EMPLEADO, {
			cita_id: UUID_CITA,
			herramienta_id: UUID_HERRAMIENTA,
			detalle: null
		});
		assert.equal(rlsRes.ok, false);
		if (!rlsRes.ok) {
			assert.equal(rlsRes.status, 403);
			assert.equal(rlsRes.code, '42501');
			assert.match(rlsRes.error, /pendientes de hoy o futuras/i);
		}
	});

	it('cancelarPedidoHerramienta actualiza solo estado pendiente y valida que se canceló una fila', async () => {
		const okMock = createFakeSupabase({ fromResponse: { data: { id: UUID_PEDIDO }, error: null } });
		const okRes = await cancelarPedidoHerramienta(okMock.client, UUID_PEDIDO);
		assert.deepEqual(okRes, { ok: true });
		assert.deepEqual(okMock.calls, [
			{ op: 'from', args: ['pedidos_herramientas'] },
			{ op: 'update', args: [{ estado: 'cancelada' }] },
			{ op: 'eq', args: ['id', UUID_PEDIDO] },
			{ op: 'eq', args: ['estado', 'pendiente'] },
			{ op: 'select', args: ['id'] },
			{ op: 'maybeSingle', args: [] }
		]);

		const notFoundMock = createFakeSupabase({ fromResponse: { data: null, error: null } });
		const notFoundRes = await cancelarPedidoHerramienta(notFoundMock.client, UUID_PEDIDO);
		assert.equal(notFoundRes.ok, false);
		if (!notFoundRes.ok) {
			assert.equal(notFoundRes.status, 409);
			assert.equal(notFoundRes.code, null);
			assert.match(notFoundRes.error, /ya no está pendiente/i);
		}

		const rlsMock = createFakeSupabase({
			fromResponse: { data: null, error: { code: '42501', message: 'denied' } }
		});
		const rlsRes = await cancelarPedidoHerramienta(rlsMock.client, UUID_PEDIDO);
		assert.equal(rlsRes.ok, false);
		if (!rlsRes.ok) {
			assert.equal(rlsRes.status, 403);
			assert.equal(rlsRes.code, '42501');
			assert.match(rlsRes.error, /propios pedidos.*pendientes/i);
		}
	});
});
