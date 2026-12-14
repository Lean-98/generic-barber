import { BadRequestException } from '@nestjs/common';
import { hoyAr } from './fecha-ar.util';

/**
 * Edades mínimas para aceptar una fecha de nacimiento. Además de la regla del
 * negocio, frenan un error común: el selector del celular arranca en el año
 * actual y mucha gente elige solo el día y el mes.
 */
export const EDAD_MINIMA_RESERVA_ONLINE = 16;
/** Más baja: el dueño sí puede cargar a un cliente menor. */
export const EDAD_MINIMA_PANEL = 5;

/** AAAA-MM-DD → Date (UTC, columna DATE). Rechaza fechas inexistentes o que no llegan a la edad mínima. */
export function parsearFechaNacimiento(valor: string, edadMinima: number): Date {
  const fecha = new Date(`${valor}T00:00:00.000Z`);
  if (isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== valor) {
    throw new BadRequestException('La fecha de nacimiento no es válida.');
  }
  const limite = hoyAr();
  limite.setUTCFullYear(limite.getUTCFullYear() - edadMinima);
  if (valor < '1900-01-01' || fecha > limite) {
    throw new BadRequestException(`Revisá el año de la fecha de nacimiento: la edad mínima es ${edadMinima} años.`);
  }
  return fecha;
}
