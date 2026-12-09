import { z } from 'zod';

export const loginSchema = z.object({
	email: z
		.string()
		.trim()
		.min(1, 'Ingresá tu email.')
		.max(254, 'El email es demasiado largo.')
		.email('Ingresá un email válido.')
		.transform((v) => v.toLowerCase()),
	password: z
		.string()
		.min(1, 'Ingresá tu contraseña.')
		.max(128, 'La contraseña es demasiado larga.')
});

export const passwordSchema = z
	.string()
	.min(8, 'La contraseña debe tener al menos 8 caracteres.')
	.max(72, 'La contraseña no puede superar los 72 caracteres.')
	.refine((v) => /[A-Za-z]/.test(v) && /[0-9]/.test(v), {
		message: 'La contraseña debe incluir al menos una letra y un número.'
	});

export const changePasswordSchema = z
	.object({
		current_password: z
			.string()
			.min(1, 'Ingresá tu contraseña actual.')
			.max(128, 'La contraseña actual es demasiado larga.'),
		new_password: passwordSchema,
		confirm_password: z.string().min(1, 'Confirmá la nueva contraseña.')
	})
	.refine((data) => data.new_password === data.confirm_password, {
		path: ['confirm_password'],
		message: 'Las contraseñas nuevas no coinciden.'
	})
	.refine((data) => data.new_password !== data.current_password, {
		path: ['new_password'],
		message: 'La nueva contraseña debe ser diferente a la actual.'
	});

export const comentarioVisitaSchema = z.object({
	cita_id: z.string().trim().uuid('Identificador de visita inválido.'),
	comentario: z
		.string()
		.trim()
		.min(1, 'Escribí un comentario antes de enviarlo.')
		.max(500, 'El comentario no puede superar los 500 caracteres.')
});

const optionalHerramientaIdSchema = z.preprocess((value) => {
	if (value === undefined || value === null) return null;
	if (typeof value === 'string') {
		const trimmed = value.trim();
		return trimmed === '' ? null : trimmed;
	}
	return value;
}, z.string().uuid('La herramienta seleccionada no es válida.').nullable());

const optionalDetallePedidoSchema = z.preprocess((value) => {
	if (value === undefined || value === null) return null;
	if (typeof value === 'string') {
		const trimmed = value.trim();
		return trimmed === '' ? null : trimmed;
	}
	return value;
}, z.string().max(200, 'El detalle no puede superar los 200 caracteres.').nullable());

export const pedidoHerramientaCreateSchema = z
	.object({
		cita_id: z.string().trim().uuid('Identificador de visita inválido.'),
		herramienta_id: optionalHerramientaIdSchema,
		detalle: optionalDetallePedidoSchema
	})
	.superRefine((data, ctx) => {
		if (!data.herramienta_id && !data.detalle) {
			ctx.addIssue({
				code: 'custom',
				message: 'Elegí una herramienta del catálogo o escribí un detalle del pedido.'
			});
		}
	});

export const pedidoHerramientaCancelSchema = z.object({
	pedido_id: z.string().trim().uuid('Identificador de pedido inválido.')
});

export type ComentarioVisitaInput = z.infer<typeof comentarioVisitaSchema>;
export type PedidoHerramientaCreateInput = z.infer<typeof pedidoHerramientaCreateSchema>;
export type PedidoHerramientaCancelInput = z.infer<typeof pedidoHerramientaCancelSchema>;

export function extractFieldErrors(error: z.ZodError): Record<string, string[]> {
	const fieldErrors: Record<string, string[]> = {};
	for (const issue of error.issues) {
		const key = issue.path.length > 0 ? issue.path.join('.') : '_form';
		if (!fieldErrors[key]) {
			fieldErrors[key] = [];
		}
		fieldErrors[key].push(issue.message);
	}
	return fieldErrors;
}
