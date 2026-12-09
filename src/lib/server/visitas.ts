import type { EmpleadoProximaVisita, EmpleadoVisitaEquipo } from './database.types.ts';
import type { SupabaseEmpleadoClient } from './supabase.ts';

export type CompaneroVisita = {
	nombre: string;
	apellido: string;
};

export type VisitaConEquipo = EmpleadoProximaVisita & {
	companeros: CompaneroVisita[];
};

export type ProximasVisitasResult = {
	proxima: VisitaConEquipo | null;
	siguientes: VisitaConEquipo[];
};

/**
 * Agrupa los compañeros por `cita_id` y separa la próxima visita del resto.
 */
export function agruparVisitasConEquipo(
	visitas: readonly EmpleadoProximaVisita[],
	equipo: readonly EmpleadoVisitaEquipo[]
): ProximasVisitasResult {
	if (visitas.length === 0) {
		return { proxima: null, siguientes: [] };
	}

	const equipoPorCita = new Map<string, CompaneroVisita[]>();
	for (const row of equipo) {
		const lista = equipoPorCita.get(row.cita_id) ?? [];
		lista.push({ nombre: row.nombre, apellido: row.apellido });
		equipoPorCita.set(row.cita_id, lista);
	}

	const visitasConEquipo: VisitaConEquipo[] = visitas.map((visita) => ({
		...visita,
		companeros: equipoPorCita.get(visita.cita_id) ?? []
	}));

	return {
		proxima: visitasConEquipo[0] ?? null,
		siguientes: visitasConEquipo.slice(1)
	};
}

/**
 * Carga las próximas visitas del empleado autenticado (`empleado_proximas_visitas`)
 * junto con los compañeros de cuadrilla (`empleado_visita_equipo`).
 */
export async function getProximasVisitasConEquipo(
	supabase: SupabaseEmpleadoClient,
	limite = 6
): Promise<ProximasVisitasResult> {
	const { data: visitas, error: visitasError } = await supabase.rpc('empleado_proximas_visitas', {
		p_limite: limite
	});

	if (visitasError) {
		throw new Error('No se pudieron cargar las próximas visitas.');
	}

	const filas = visitas ?? [];
	if (filas.length === 0) {
		return { proxima: null, siguientes: [] };
	}

	const citaIds = filas.map((visita) => visita.cita_id);
	const { data: equipo, error: equipoError } = await supabase.rpc('empleado_visita_equipo', {
		p_cita_ids: citaIds
	});

	if (equipoError) {
		throw new Error('No se pudo cargar la cuadrilla de las visitas.');
	}

	return agruparVisitasConEquipo(filas, equipo ?? []);
}
