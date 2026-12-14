import { fechaLocal } from './fecha-local.util';

/** Edades mínimas que acepta el backend (fecha-nacimiento.util.ts). */
export const EDAD_MINIMA_RESERVA_ONLINE = 16;
export const EDAD_MINIMA_PANEL = 5;

/**
 * Tope del selector de fecha de nacimiento ("yyyy-MM-dd"). En el celular el
 * selector arranca en el año actual y es fácil elegir solo el día y el mes.
 */
export function fechaNacimientoMaxima(edadMinima: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - edadMinima);
  return fechaLocal(d);
}
