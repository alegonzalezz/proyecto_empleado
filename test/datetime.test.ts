import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	ARGENTINA_TIMEZONE,
	buildMapsHref,
	buildPhoneHref,
	formatFechaCorta,
	formatFechaHoraArgentina,
	formatFechaVisita,
	formatHora,
	formatRangoHorario,
	getHoyArgentina
} from '../src/lib/datetime.ts';

describe('Helpers de fecha/hora en America/Argentina/Buenos_Aires', () => {
	it('usa la zona horaria oficial de Buenos Aires', () => {
		assert.equal(ARGENTINA_TIMEZONE, 'America/Argentina/Buenos_Aires');
	});

	it('getHoyArgentina resuelve correctamente el borde UTC 01:00 = día anterior 22:00 en BA', () => {
		assert.equal(getHoyArgentina(new Date('2026-12-10T01:00:00Z')), '2026-12-09');
		assert.equal(getHoyArgentina(new Date('2026-12-10T02:59:59Z')), '2026-12-09');
		assert.equal(getHoyArgentina(new Date('2026-12-10T03:00:00Z')), '2026-12-10');
	});

	it('getHoyArgentina respeta el cruce de año en hora de Buenos Aires', () => {
		assert.equal(getHoyArgentina(new Date('2027-01-01T01:30:00Z')), '2026-12-31');
		assert.equal(getHoyArgentina(new Date('2027-01-01T03:00:00Z')), '2027-01-01');
	});

	it('formatFechaVisita etiqueta Hoy y Mañana según la fecha actual de Buenos Aires', () => {
		// 2026-12-10 01:00 UTC = 2026-12-09 22:00 en Buenos Aires
		const nowBordeUtc = new Date('2026-12-10T01:00:00Z');
		assert.equal(formatFechaVisita('2026-12-09', nowBordeUtc), 'Hoy · 9 de diciembre');
		assert.equal(formatFechaVisita('2026-12-10', nowBordeUtc), 'Mañana · 10 de diciembre');
		assert.equal(formatFechaVisita('2026-12-11', nowBordeUtc), 'Viernes 11 de diciembre');
	});

	it('formatFechaVisita formatea fechas futuras con día de semana y agrega año si cambia', () => {
		const now = new Date('2026-12-07T15:00:00Z');
		assert.equal(formatFechaVisita('2026-12-10', now), 'Jueves 10 de diciembre');
		assert.equal(formatFechaVisita('2027-01-05', now), 'Martes 5 de enero de 2027');
	});

	it('formatFechaVisita maneja cruce de año para Mañana y timestamps ISO', () => {
		const finDeAnio = new Date('2026-12-31T20:00:00Z');
		assert.equal(formatFechaVisita('2027-01-01', finDeAnio), 'Mañana · 1 de enero');

		const nowBorde = new Date('2026-12-10T01:00:00Z');
		assert.equal(formatFechaVisita('2026-12-10T01:30:00Z', nowBorde), 'Hoy · 9 de diciembre');
	});

	it('formatFechaVisita maneja valores nulos, vacíos e inválidos', () => {
		assert.equal(formatFechaVisita(null), '—');
		assert.equal(formatFechaVisita(undefined), '—');
		assert.equal(formatFechaVisita('   '), '—');
		assert.equal(formatFechaVisita('2026-02-30'), '2026-02-30');
		assert.equal(formatFechaVisita('sin-fecha'), 'sin-fecha');
	});

	it('formatFechaCorta formatea fechas ISO y timestamps en hora Argentina como DD/MM/YYYY', () => {
		assert.equal(formatFechaCorta('2026-12-09'), '09/12/2026');
		assert.equal(formatFechaCorta('2026-01-05'), '05/01/2026');
		assert.equal(formatFechaCorta('2026-12-10T01:00:00Z'), '09/12/2026');
		assert.equal(formatFechaCorta('2026-12-10T03:00:00Z'), '10/12/2026');
		assert.equal(formatFechaCorta(null), '—');
		assert.equal(formatFechaCorta(''), '—');
		assert.equal(formatFechaCorta('2026-02-30'), '2026-02-30');
	});

	it('formatFechaHoraArgentina formatea timestamps ISO en hora de Buenos Aires', () => {
		// 2026-12-10T01:15:00Z = 2026-12-09 22:15 en Buenos Aires (UTC-3)
		assert.equal(formatFechaHoraArgentina('2026-12-10T01:15:00Z'), '09/12/2026 · 22:15');
		// 2026-12-10T03:00:00Z = 2026-12-10 00:00 en Buenos Aires (medianoche sin 24:00)
		assert.equal(formatFechaHoraArgentina('2026-12-10T03:00:00Z'), '10/12/2026 · 00:00');
		// Cruce de año en hora Argentina
		assert.equal(formatFechaHoraArgentina('2027-01-01T02:45:00Z'), '31/12/2026 · 23:45');
		assert.equal(formatFechaHoraArgentina('2027-01-01T03:05:00Z'), '01/01/2027 · 00:05');
		assert.equal(formatFechaHoraArgentina(null), '—');
		assert.equal(formatFechaHoraArgentina(undefined), '—');
		assert.equal(formatFechaHoraArgentina('   '), '—');
		assert.equal(formatFechaHoraArgentina('no-es-fecha'), 'no-es-fecha');
	});

	it('formatHora y formatRangoHorario normalizan horarios SQL', () => {
		assert.equal(formatHora('09:00:00'), '09:00');
		assert.equal(formatHora('9:05'), '09:05');
		assert.equal(formatHora('18:30:00.000'), '18:30');
		assert.equal(formatHora(null), '—');
		assert.equal(formatHora('25:00'), '25:00');

		assert.equal(formatRangoHorario('09:00:00', '11:30:00'), '09:00 a 11:30');
		assert.equal(formatRangoHorario('8:15', '12:00:00'), '08:15 a 12:00');
		assert.equal(formatRangoHorario('09:00:00', null), '09:00');
		assert.equal(formatRangoHorario(null, '11:30:00'), '11:30');
		assert.equal(formatRangoHorario(null, undefined), '—');
	});
});

describe('Helpers de links de teléfono y Google Maps', () => {
	it('buildPhoneHref genera links tel: limpios y seguros', () => {
		assert.equal(buildPhoneHref('+54 9 11 1234-5678'), 'tel:+5491112345678');
		assert.equal(buildPhoneHref('(011) 4555-1234'), 'tel:01145551234');
		assert.equal(buildPhoneHref('  11.2233.4455  '), 'tel:1122334455');
		assert.equal(buildPhoneHref(null), null);
		assert.equal(buildPhoneHref(undefined), null);
		assert.equal(buildPhoneHref('   '), null);
		assert.equal(buildPhoneHref('---'), null);
		assert.equal(buildPhoneHref('javascript:alert()'), null);
	});

	it('buildMapsHref genera links codificados de búsqueda en Google Maps', () => {
		assert.equal(
			buildMapsHref('Av. Corrientes 1234, CABA'),
			'https://www.google.com/maps/search/?api=1&query=Av.%20Corrientes%201234%2C%20CABA'
		);
		assert.equal(
			buildMapsHref('  Calle Ñandú 45 & Esq. Sur  '),
			'https://www.google.com/maps/search/?api=1&query=Calle%20%C3%91and%C3%BA%2045%20%26%20Esq.%20Sur'
		);
		assert.equal(buildMapsHref(null), null);
		assert.equal(buildMapsHref(undefined), null);
		assert.equal(buildMapsHref('   '), null);
	});
});
