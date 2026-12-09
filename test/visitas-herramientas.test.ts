import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
	EmpleadoMiHerramienta,
	EmpleadoProximaVisita,
	EmpleadoVisitaEquipo
} from '../src/lib/server/database.types.ts';
import { getMisHerramientas } from '../src/lib/server/herramientas.ts';
import type { SupabaseEmpleadoClient } from '../src/lib/server/supabase.ts';
import { agruparVisitasConEquipo, getProximasVisitasConEquipo } from '../src/lib/server/visitas.ts';

function makeVisita(overrides: Partial<EmpleadoProximaVisita> = {}): EmpleadoProximaVisita {
	return {
		cita_id: 'cita-1',
		fecha: '2026-12-09',
		hora_inicio: '09:00:00',
		hora_fin: '11:30:00',
		estado: 'pendiente',
		comentario_estado: null,
		observaciones: null,
		cliente_nombre: 'Consorcio Belgrano',
		cliente_direccion: 'Av. Cabildo 2100, CABA',
		cliente_telefono: '+54 11 4781-0000',
		...overrides
	};
}

function createFakeSupabase(
	handler: (
		fn: string,
		args?: Record<string, unknown>
	) => Promise<{ data: unknown; error: unknown }>
): SupabaseEmpleadoClient {
	return {
		rpc: (fn: string, args?: Record<string, unknown>) => handler(fn, args)
	} as unknown as SupabaseEmpleadoClient;
}

describe('Capa de datos de visitas y cuadrilla', () => {
	it('agruparVisitasConEquipo devuelve vacío cuando no hay visitas', () => {
		const res = agruparVisitasConEquipo([], []);
		assert.deepEqual(res, { proxima: null, siguientes: [] });
	});

	it('agruparVisitasConEquipo separa próxima visita de siguientes y agrupa compañeros por cita', () => {
		const visitas: EmpleadoProximaVisita[] = [
			makeVisita({
				cita_id: 'cita-1',
				estado: 'suspendida',
				comentario_estado: 'Lluvia intensa'
			}),
			makeVisita({
				cita_id: 'cita-2',
				fecha: '2026-12-10',
				cliente_nombre: 'Edificio Palermo'
			}),
			makeVisita({
				cita_id: 'cita-3',
				fecha: '2026-12-11',
				cliente_nombre: 'Estudio Recoleta'
			})
		];

		const equipo: EmpleadoVisitaEquipo[] = [
			{ cita_id: 'cita-1', nombre: 'Lucía', apellido: 'Fernández' },
			{ cita_id: 'cita-1', nombre: 'Martín', apellido: 'Gómez' },
			{ cita_id: 'cita-3', nombre: 'Sofía', apellido: 'Pérez' },
			{ cita_id: 'cita-ajena', nombre: 'Otro', apellido: 'Empleado' }
		];

		const result = agruparVisitasConEquipo(visitas, equipo);

		assert.equal(result.proxima?.cita_id, 'cita-1');
		assert.equal(result.proxima?.estado, 'suspendida');
		assert.equal(result.proxima?.comentario_estado, 'Lluvia intensa');
		assert.deepEqual(result.proxima?.companeros, [
			{ nombre: 'Lucía', apellido: 'Fernández' },
			{ nombre: 'Martín', apellido: 'Gómez' }
		]);

		assert.equal(result.siguientes.length, 2);
		assert.equal(result.siguientes[0]?.cita_id, 'cita-2');
		assert.deepEqual(result.siguientes[0]?.companeros, []);
		assert.equal(result.siguientes[1]?.cita_id, 'cita-3');
		assert.deepEqual(result.siguientes[1]?.companeros, [{ nombre: 'Sofía', apellido: 'Pérez' }]);
	});

	it('getProximasVisitasConEquipo evita consultar equipo cuando no hay visitas', async () => {
		const calls: Array<{ fn: string; args?: Record<string, unknown> }> = [];
		const supabase = createFakeSupabase(async (fn, args) => {
			calls.push({ fn, args });
			return { data: [], error: null };
		});

		const result = await getProximasVisitasConEquipo(supabase);
		assert.deepEqual(result, { proxima: null, siguientes: [] });
		assert.deepEqual(calls, [{ fn: 'empleado_proximas_visitas', args: { p_limite: 6 } }]);
	});

	it('getProximasVisitasConEquipo consulta ambas RPCs con p_limite y p_cita_ids', async () => {
		const calls: Array<{ fn: string; args?: Record<string, unknown> }> = [];
		const supabase = createFakeSupabase(async (fn, args) => {
			calls.push({ fn, args });
			if (fn === 'empleado_proximas_visitas') {
				return {
					data: [makeVisita({ cita_id: 'c-1' }), makeVisita({ cita_id: 'c-2' })],
					error: null
				};
			}
			if (fn === 'empleado_visita_equipo') {
				return {
					data: [{ cita_id: 'c-1', nombre: 'Ana', apellido: 'Ruiz' }],
					error: null
				};
			}
			throw new Error(`RPC inesperada: ${fn}`);
		});

		const result = await getProximasVisitasConEquipo(supabase, 4);
		assert.deepEqual(calls, [
			{ fn: 'empleado_proximas_visitas', args: { p_limite: 4 } },
			{ fn: 'empleado_visita_equipo', args: { p_cita_ids: ['c-1', 'c-2'] } }
		]);
		assert.equal(result.proxima?.cita_id, 'c-1');
		assert.deepEqual(result.proxima?.companeros, [{ nombre: 'Ana', apellido: 'Ruiz' }]);
		assert.equal(result.siguientes.length, 1);
		assert.deepEqual(result.siguientes[0]?.companeros, []);
	});

	it('getProximasVisitasConEquipo lanza error claro si falla alguna RPC', async () => {
		const failVisitas = createFakeSupabase(async () => ({
			data: null,
			error: { message: 'db error' }
		}));
		await assert.rejects(
			() => getProximasVisitasConEquipo(failVisitas),
			/No se pudieron cargar las próximas visitas\./
		);

		const failEquipo = createFakeSupabase(async (fn) => {
			if (fn === 'empleado_proximas_visitas') {
				return { data: [makeVisita()], error: null };
			}
			return { data: null, error: { message: 'equipo error' } };
		});
		await assert.rejects(
			() => getProximasVisitasConEquipo(failEquipo),
			/No se pudo cargar la cuadrilla de las visitas\./
		);
	});
});

describe('Capa de datos de herramientas asignadas', () => {
	it('getMisHerramientas devuelve la lista tipada desde empleado_mis_herramientas', async () => {
		const rows: EmpleadoMiHerramienta[] = [
			{
				asignacion_id: 'asig-1',
				nombre: 'Taladro percutor',
				codigo_serie: 'TAL-0042',
				categoria: 'Eléctricas',
				fecha_entrega: '2026-11-15',
				observaciones: 'Con maletín y 2 baterías'
			}
		];

		const calls: string[] = [];
		const supabase = createFakeSupabase(async (fn) => {
			calls.push(fn);
			return { data: rows, error: null };
		});

		const result = await getMisHerramientas(supabase);
		assert.deepEqual(calls, ['empleado_mis_herramientas']);
		assert.deepEqual(result, rows);
	});

	it('getMisHerramientas devuelve array vacío si data es null y lanza error si la RPC falla', async () => {
		const emptyClient = createFakeSupabase(async () => ({ data: null, error: null }));
		assert.deepEqual(await getMisHerramientas(emptyClient), []);

		const failingClient = createFakeSupabase(async () => ({
			data: null,
			error: { message: 'rpc failed' }
		}));
		await assert.rejects(
			() => getMisHerramientas(failingClient),
			/No se pudieron cargar tus herramientas asignadas\./
		);
	});
});
