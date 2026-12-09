export type EstadoCita = 'pendiente' | 'finalizada' | 'suspendida';
export type EstadoPedidoHerramienta = 'pendiente' | 'aprobada' | 'rechazada' | 'cancelada';

export type EmpleadoUsuario = {
	user_id: string;
	empleado_id: string;
	created_at: string;
	deleted_at: string | null;
};

export type CitaComentarioEmpleado = {
	id: string;
	cita_id: string;
	empleado_id: string;
	comentario: string;
	created_at: string;
};

export type PedidoHerramienta = {
	id: string;
	cita_id: string;
	empleado_id: string;
	herramienta_id: string | null;
	detalle: string | null;
	estado: EstadoPedidoHerramienta;
	comentario_respuesta: string | null;
	created_at: string;
	updated_at: string;
};

export type EmpleadoProximaVisita = {
	cita_id: string;
	fecha: string;
	hora_inicio: string;
	hora_fin: string;
	estado: EstadoCita;
	comentario_estado: string | null;
	observaciones: string | null;
	cliente_nombre: string;
	cliente_direccion: string | null;
	cliente_telefono: string | null;
};

export type EmpleadoVisitaEquipo = {
	cita_id: string;
	nombre: string;
	apellido: string;
};

export type EmpleadoMiHerramienta = {
	asignacion_id: string;
	nombre: string;
	codigo_serie: string;
	categoria: string;
	fecha_entrega: string;
	observaciones: string | null;
};

export type EmpleadoCatalogoHerramienta = {
	herramienta_id: string;
	nombre: string;
	categoria: string;
};

export type Database = {
	public: {
		Tables: {
			empleado_usuarios: {
				Row: EmpleadoUsuario;
				Insert: never;
				Update: never;
				Relationships: [];
			};
			cita_comentarios_empleado: {
				Row: CitaComentarioEmpleado;
				Insert: {
					cita_id: string;
					empleado_id: string;
					comentario: string;
				};
				Update: never;
				Relationships: [];
			};
			pedidos_herramientas: {
				Row: PedidoHerramienta;
				Insert: {
					cita_id: string;
					empleado_id: string;
					herramienta_id?: string | null;
					detalle?: string | null;
				};
				Update: {
					estado: EstadoPedidoHerramienta;
				};
				Relationships: [];
			};
		};
		Views: Record<string, never>;
		Functions: {
			mi_empleado_id: {
				Args: Record<PropertyKey, never>;
				Returns: string | null;
			};
			empleado_proximas_visitas: {
				Args: {
					p_limite?: number;
				};
				Returns: EmpleadoProximaVisita[];
			};
			empleado_visita_equipo: {
				Args: {
					p_cita_ids?: string[] | null;
				};
				Returns: EmpleadoVisitaEquipo[];
			};
			empleado_mis_herramientas: {
				Args: Record<PropertyKey, never>;
				Returns: EmpleadoMiHerramienta[];
			};
			empleado_catalogo_herramientas: {
				Args: Record<PropertyKey, never>;
				Returns: EmpleadoCatalogoHerramienta[];
			};
		};
		Enums: {
			estado_cita: EstadoCita;
			estado_pedido_herramienta: EstadoPedidoHerramienta;
		};
		CompositeTypes: Record<string, never>;
	};
};
