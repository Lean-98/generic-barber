import { Transform } from 'class-transformer';

/**
 * El email identifica al cliente, así que se guarda y se busca siempre igual:
 * sin espacios y en minúsculas. Si no, "Juan@gmail.com" y "juan@gmail.com"
 * quedaban como dos clientes, con las visitas del club repartidas.
 */
export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Para DTOs. Lo que no es texto se deja igual, para que lo rechace la validación. */
export function NormalizarEmail() {
  return Transform(({ value }) => (typeof value === 'string' ? normalizarEmail(value) : value));
}

/** Para DTOs: saca los espacios del principio y del final ("Ivan " → "Ivan"). */
export function Recortar() {
  return Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
}
