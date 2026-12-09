import type { EmpleadoMiHerramienta } from './database.types.ts';
import type { SupabaseEmpleadoClient } from './supabase.ts';

export type MiHerramienta = EmpleadoMiHerramienta;

/**
 * Carga las herramientas con asignación activa del empleado autenticado
 * mediante la función `security definer` `empleado_mis_herramientas`.
 */
export async function getMisHerramientas(
	supabase: SupabaseEmpleadoClient
): Promise<MiHerramienta[]> {
	const { data, error } = await supabase.rpc('empleado_mis_herramientas');

	if (error) {
		throw new Error('No se pudieron cargar tus herramientas asignadas.');
	}

	return data ?? [];
}
