/** Lo que se cobra por un servicio de un turno, con su descuento (club, personal o cupón). */
export function importeDetalle(d: { precioReal: number; cantidad: number; descuentoPorcentaje?: number | null }): number {
  return Number(d.precioReal) * d.cantidad * (1 - Number(d.descuentoPorcentaje ?? 0) / 100);
}

export function importeTurno(turno: { detalles?: Parameters<typeof importeDetalle>[0][] }): number {
  return (turno.detalles ?? []).reduce((total, d) => total + importeDetalle(d), 0);
}
