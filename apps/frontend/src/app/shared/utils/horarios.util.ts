import { HorarioDia } from '../models/configuracion.model';

export const DIAS_ORDEN: { dia: number; nombre: string }[] = [
  { dia: 1, nombre: 'Lunes' },
  { dia: 2, nombre: 'Martes' },
  { dia: 3, nombre: 'Miércoles' },
  { dia: 4, nombre: 'Jueves' },
  { dia: 5, nombre: 'Viernes' },
  { dia: 6, nombre: 'Sábado' },
  { dia: 0, nombre: 'Domingo' },
];

export interface FilaHorario {
  dia: number;
  nombre: string;
  cerrado: boolean;
  horarioTexto: string;
  esHoy: boolean;
}

/** Minutos desde medianoche de un "HH:mm". */
function minutosDe(horaHHmm: string): number {
  const [hora, minuto] = horaHHmm.split(':').map(Number);
  return hora * 60 + minuto;
}

/** Turnos del día (uno o dos, para horario partido), ordenados por hora de apertura. */
function rangosDe(horario: HorarioDia): { abre: string; cierra: string }[] {
  const rangos: { abre: string; cierra: string }[] = [];
  if (horario.abre && horario.cierra) rangos.push({ abre: horario.abre, cierra: horario.cierra });
  if (horario.abre2 && horario.cierra2) rangos.push({ abre: horario.abre2, cierra: horario.cierra2 });
  return rangos.sort((a, b) => minutosDe(a.abre) - minutosDe(b.abre));
}

/** La semana de lunes a domingo, con el texto de cada día. */
export function filasHorario(horarios: HorarioDia[] | null, ahora = new Date()): FilaHorario[] {
  const hoy = ahora.getDay();
  return DIAS_ORDEN.map(({ dia, nombre }) => {
    const existente = horarios?.find((h) => h.dia === dia);
    const rangos = existente ? rangosDe(existente) : [];
    return {
      dia,
      nombre,
      cerrado: existente?.cerrado ?? true,
      horarioTexto: rangos.map((r) => `${r.abre} - ${r.cierra}`).join(' y '),
      esHoy: dia === hoy,
    };
  });
}

export interface EstadoApertura {
  abierto: boolean;
  /** "Abierto ahora" / "Cerrado · Abre martes a las 11:00". */
  texto: string;
}

/** Si está abierto ahora y, si no, cuándo abre. null si no hay horarios cargados. */
export function estadoApertura(horarios: HorarioDia[] | null, ahora = new Date()): EstadoApertura | null {
  if (!horarios || horarios.length === 0) return null;

  const minutosAhora = ahora.getHours() * 60 + ahora.getMinutes();
  const horaHoy = horarios.find((h) => h.dia === ahora.getDay());
  if (
    horaHoy &&
    !horaHoy.cerrado &&
    rangosDe(horaHoy).some((r) => minutosAhora >= minutosDe(r.abre) && minutosAhora < minutosDe(r.cierra))
  ) {
    return { abierto: true, texto: 'Abierto ahora' };
  }

  for (let i = 0; i < 7; i++) {
    const dia = (ahora.getDay() + i) % 7;
    const horario = horarios.find((h) => h.dia === dia);
    if (!horario || horario.cerrado) continue;

    const rangos = rangosDe(horario);
    if (rangos.length === 0) continue;

    if (i === 0) {
      const siguiente = rangos.find((r) => minutosDe(r.abre) > minutosAhora);
      if (!siguiente) continue; // ya pasaron todos los turnos de hoy
      return { abierto: false, texto: `Cerrado · Abre hoy a las ${siguiente.abre}` };
    }

    const nombreDia = DIAS_ORDEN.find((d) => d.dia === dia)?.nombre ?? '';
    return { abierto: false, texto: `Cerrado · Abre ${nombreDia.toLowerCase()} a las ${rangos[0].abre}` };
  }

  return { abierto: false, texto: 'Cerrado' };
}
