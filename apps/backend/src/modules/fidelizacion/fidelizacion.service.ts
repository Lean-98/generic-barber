import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ESTADOS_PENDIENTES, reglaFidelizacion, ReglaFidelizacion } from '../turnos/fidelizacion.util';

const CONFIG_ID = 1;

export interface ClienteClub {
  idPersona: number;
  nombre: string;
  apellido: string;
  telefono: string | null;
  recibePromociones: boolean;
  /** Visitas ya hechas que suman, desde que arrancó el programa. */
  visitas: number;
  /** De esas, las del ciclo actual: de 0 a N-1. */
  visitasEnCiclo: number;
  /** La próxima visita que haga es la del descuento. */
  proximaConDescuento: boolean;
  descuentosUsados: number;
  ultimaVisita: Date | null;
  /** El próximo turno que ya tiene reservado con un servicio que suma. */
  proximoTurno: Date | null;
}

type Regla = Pick<ReglaFidelizacion, 'visitasRequeridas' | 'descuentoPorcentaje'>;

/**
 * Avance de los clientes en el programa de fidelización, para el panel.
 * Cuenta igual que el descuento real (contarVisitasCompletadas: un servicio
 * que suma = una visita), pero solo lo ya hecho: lo reservado se informa
 * aparte, a diferencia de lo que ve el cliente al reservar.
 */
@Injectable()
export class FidelizacionService {
  constructor(private readonly prisma: PrismaService) {}

  /** Los más cercanos al descuento primero. regla null = programa apagado. */
  async clientes(): Promise<{ regla: Regla | null; clientes: ClienteClub[] }> {
    return this.calcular();
  }

  /** cliente null = todavía no tiene visitas que sumen (o es empleado). */
  async cliente(idPersona: number): Promise<{ regla: Regla | null; cliente: ClienteClub | null }> {
    const { regla, clientes } = await this.calcular(idPersona);
    return { regla, cliente: clientes[0] ?? null };
  }

  private async calcular(idPersona?: number): Promise<{ regla: Regla | null; clientes: ClienteClub[] }> {
    const config = await this.prisma.configuracionNegocio.findUnique({ where: { id: CONFIG_ID } });
    const regla = reglaFidelizacion(config);
    if (!regla) return { regla: null, clientes: [] };

    const suma: Prisma.TurnoDetalleWhereInput = { servicio: { cuentaParaFidelizacion: true } };
    const turnos = await this.prisma.turno.findMany({
      where: {
        idPersona,
        estado: { in: ['COMPLETADO', ...ESTADOS_PENDIENTES] },
        fechaHoraInicio: regla.desde ? { gte: regla.desde } : undefined,
        persona: { aplicaDescuentoPersonal: false },
        detalles: { some: suma },
      },
      select: {
        estado: true,
        fechaHoraInicio: true,
        persona: { select: { idPersona: true, nombre: true, apellido: true, telefono: true, recibePromociones: true } },
        detalles: { where: suma, select: { descuentoMotivo: true } },
      },
      orderBy: { fechaHoraInicio: 'asc' },
    });

    const porPersona = new Map<number, ClienteClub>();
    for (const t of turnos) {
      let c = porPersona.get(t.persona.idPersona);
      if (!c) {
        c = {
          ...t.persona,
          visitas: 0,
          visitasEnCiclo: 0,
          proximaConDescuento: false,
          descuentosUsados: 0,
          ultimaVisita: null,
          proximoTurno: null,
        };
        porPersona.set(c.idPersona, c);
      }
      if (t.estado === 'COMPLETADO') {
        c.visitas += t.detalles.length;
        c.descuentosUsados += t.detalles.filter((d) => d.descuentoMotivo === 'FIDELIZACION').length;
        c.ultimaVisita = t.fechaHoraInicio; // vienen ordenados por fecha
      } else {
        c.proximoTurno ??= t.fechaHoraInicio;
      }
    }

    const N = regla.visitasRequeridas;
    const clientes = [...porPersona.values()];
    for (const c of clientes) {
      c.visitasEnCiclo = c.visitas % N;
      c.proximaConDescuento = (c.visitas + 1) % N === 0;
    }
    clientes.sort((a, b) => b.visitasEnCiclo - a.visitasEnCiclo || b.visitas - a.visitas || a.apellido.localeCompare(b.apellido));

    return { regla: { visitasRequeridas: N, descuentoPorcentaje: regla.descuentoPorcentaje }, clientes };
  }
}
