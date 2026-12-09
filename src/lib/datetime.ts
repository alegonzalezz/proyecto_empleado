export const ARGENTINA_TIMEZONE = 'America/Argentina/Buenos_Aires';

const DIAS_SEMANA = [
	'Domingo',
	'Lunes',
	'Martes',
	'Miércoles',
	'Jueves',
	'Viernes',
	'Sábado'
] as const;

const MESES = [
	'enero',
	'febrero',
	'marzo',
	'abril',
	'mayo',
	'junio',
	'julio',
	'agosto',
	'septiembre',
	'octubre',
	'noviembre',
	'diciembre'
] as const;

const argentinaIsoDateFormatter = new Intl.DateTimeFormat('en-CA', {
	timeZone: ARGENTINA_TIMEZONE,
	year: 'numeric',
	month: '2-digit',
	day: '2-digit'
});

const argentinaDateTimeFormatter = new Intl.DateTimeFormat('en-CA', {
	timeZone: ARGENTINA_TIMEZONE,
	year: 'numeric',
	month: '2-digit',
	day: '2-digit',
	hour: '2-digit',
	minute: '2-digit',
	hourCycle: 'h23'
});

type IsoDateParts = {
	year: number;
	month: number;
	day: number;
	iso: string;
};

function parseIsoDateParts(fechaIso: string): IsoDateParts | null {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaIso.trim());
	if (!match) return null;

	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);

	const probe = new Date(Date.UTC(year, month - 1, day));
	if (
		probe.getUTCFullYear() !== year ||
		probe.getUTCMonth() !== month - 1 ||
		probe.getUTCDate() !== day
	) {
		return null;
	}

	return {
		year,
		month,
		day,
		iso: `${match[1]}-${match[2]}-${match[3]}`
	};
}

function resolveCalendarDateParts(value: string): IsoDateParts | null {
	const trimmed = value.trim();
	const direct = parseIsoDateParts(trimmed);
	if (direct) return direct;

	if (trimmed.includes('T') || trimmed.includes(' ') || trimmed.endsWith('Z')) {
		const parsed = new Date(trimmed);
		if (!Number.isNaN(parsed.getTime())) {
			return parseIsoDateParts(getHoyArgentina(parsed));
		}
	}

	return null;
}

function addDaysIso(isoDate: string, days: number): string {
	const parts = parseIsoDateParts(isoDate);
	if (!parts) return isoDate;

	const next = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
	const y = String(next.getUTCFullYear()).padStart(4, '0');
	const m = String(next.getUTCMonth() + 1).padStart(2, '0');
	const d = String(next.getUTCDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

/**
 * Devuelve la fecha calendario actual (`YYYY-MM-DD`) en `America/Argentina/Buenos_Aires`.
 */
export function getHoyArgentina(now: Date = new Date()): string {
	const parts = argentinaIsoDateFormatter.formatToParts(now);
	const year = parts.find((part) => part.type === 'year')?.value;
	const month = parts.find((part) => part.type === 'month')?.value;
	const day = parts.find((part) => part.type === 'day')?.value;

	if (!year || !month || !day) {
		return argentinaIsoDateFormatter.format(now);
	}

	return `${year}-${month}-${day}`;
}

/**
 * Formatea la fecha de una visita con etiqueta relativa en hora de Buenos Aires:
 * `"Hoy · 9 de diciembre"`, `"Mañana · 10 de diciembre"`, `"Jueves 10 de diciembre"`.
 */
export function formatFechaVisita(
	fechaIso: string | null | undefined,
	now: Date = new Date()
): string {
	if (!fechaIso || !fechaIso.trim()) return '—';

	const parts = resolveCalendarDateParts(fechaIso);
	if (!parts) return fechaIso.trim();

	const hoyIso = getHoyArgentina(now);
	const mananaIso = addDaysIso(hoyIso, 1);
	const hoyYear = Number(hoyIso.slice(0, 4));
	const mesNombre = MESES[parts.month - 1];

	if (parts.iso === hoyIso) {
		return `Hoy · ${parts.day} de ${mesNombre}`;
	}

	if (parts.iso === mananaIso) {
		return `Mañana · ${parts.day} de ${mesNombre}`;
	}

	const weekdayIndex = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
	const diaSemana = DIAS_SEMANA[weekdayIndex];
	const yearSuffix = parts.year !== hoyYear ? ` de ${parts.year}` : '';

	return `${diaSemana} ${parts.day} de ${mesNombre}${yearSuffix}`;
}

/**
 * Formatea una fecha ISO (`YYYY-MM-DD` o timestamp ISO) como `DD/MM/YYYY` en hora Argentina.
 */
export function formatFechaCorta(fechaIso: string | null | undefined): string {
	if (!fechaIso || !fechaIso.trim()) return '—';

	const parts = resolveCalendarDateParts(fechaIso);
	if (!parts) return fechaIso.trim();

	const day = String(parts.day).padStart(2, '0');
	const month = String(parts.month).padStart(2, '0');
	const year = String(parts.year).padStart(4, '0');
	return `${day}/${month}/${year}`;
}

/**
 * Formatea un timestamp ISO (`created_at` / `updated_at`) como `DD/MM/YYYY · HH:MM`
 * en `America/Argentina/Buenos_Aires`.
 */
export function formatFechaHoraArgentina(isoTimestamp: string | null | undefined): string {
	if (!isoTimestamp || !isoTimestamp.trim()) return '—';

	const trimmed = isoTimestamp.trim();
	const parsed = new Date(trimmed);
	if (Number.isNaN(parsed.getTime())) {
		return trimmed;
	}

	const parts = argentinaDateTimeFormatter.formatToParts(parsed);
	const day = parts.find((part) => part.type === 'day')?.value;
	const month = parts.find((part) => part.type === 'month')?.value;
	const year = parts.find((part) => part.type === 'year')?.value;
	const rawHour = parts.find((part) => part.type === 'hour')?.value;
	const minute = parts.find((part) => part.type === 'minute')?.value;

	if (!day || !month || !year || !rawHour || !minute) {
		return trimmed;
	}

	const hour = rawHour === '24' ? '00' : rawHour;
	return `${day}/${month}/${year} · ${hour}:${minute}`;
}

/**
 * Formatea una hora SQL (`HH:MM:SS` o `HH:MM`) a `HH:MM`.
 */
export function formatHora(hora: string | null | undefined): string {
	if (!hora || !hora.trim()) return '—';

	const trimmed = hora.trim();
	const match = /^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(trimmed);
	if (!match) return trimmed;

	const hours = Number(match[1]);
	const minutes = Number(match[2]);
	if (hours > 23 || minutes > 59) return trimmed;

	return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Formatea un rango horario (`"09:00:00"`, `"11:30:00"`) como `"09:00 a 11:30"`.
 */
export function formatRangoHorario(
	horaInicio: string | null | undefined,
	horaFin: string | null | undefined
): string {
	const inicio = formatHora(horaInicio);
	const fin = formatHora(horaFin);

	if (inicio === '—' && fin === '—') return '—';
	if (fin === '—') return inicio;
	if (inicio === '—') return fin;

	return `${inicio} a ${fin}`;
}

/**
 * Construye un href `tel:` seguro conservando `+` inicial y dígitos; devuelve `null` si no hay dígitos.
 */
export function buildPhoneHref(telefono: string | null | undefined): string | null {
	if (!telefono) return null;

	const trimmed = telefono.trim();
	if (!trimmed) return null;

	const hasLeadingPlus = trimmed.startsWith('+');
	const digits = trimmed.replace(/\D/g, '');
	if (!digits) return null;

	return `tel:${hasLeadingPlus ? '+' : ''}${digits}`;
}

/**
 * Construye un link de búsqueda en Google Maps para una dirección; devuelve `null` si está vacía.
 */
export function buildMapsHref(direccion: string | null | undefined): string | null {
	if (!direccion) return null;

	const trimmed = direccion.trim();
	if (!trimmed) return null;

	return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
}
