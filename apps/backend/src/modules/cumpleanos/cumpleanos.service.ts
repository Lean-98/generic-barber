import { BadRequestException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { ConfiguracionNegocio, Cupon, Persona, Prisma } from '@prisma/client';
import { randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { diaCalendarioAr, finDiaAr, hoyAr, inicioDiaAr } from '../../common/utils/fecha-ar.util';
import { codigoCumple, cumpleEnAnio, diaMes, envioCorrespondiente, proximoCumple, sumarDias } from './cumpleanos.util';
import { urlBaja, verificarTokenBaja } from './baja-promociones-token.util';

const CONFIG_ID = 1;

/** El cumple al que corresponde un cupón (para el texto del mail). */
function cumpleDelCupon(nacimiento: Date | null, anio: number | null): Date {
  return nacimiento && anio ? cumpleEnAnio(nacimiento, anio) : hoyAr();
}
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I, que se confunden al dictarlos

export type TipoMail = 'regalo' | 'recordatorio';

export interface CumpleanosProximo {
  idPersona: number;
  nombre: string;
  apellido: string;
  telefono: string | null;
  mail: string | null;
  /** AAAA-MM-DD del próximo cumple. */
  fecha: string;
  edad: number;
  esHoy: boolean;
  recibePromociones: boolean;
  cupon: { codigo: string; descuentoPorcentaje: number; hasta: string; usado: boolean } | null;
}

export interface PreferenciaPromociones {
  nombre: string;
  recibePromociones: boolean;
}

/**
 * Beneficio de cumpleaños: cada día genera el cupón personal de quienes
 * cumplen dentro de la anticipación configurada y se lo manda por mail.
 * Solo a quienes aceptan promociones, tienen email y no son empleados (esos
 * tienen su propio descuento). El cupón se usa una vez, solo con su email y
 * para reservas hechas dentro de la vigencia (ver CuponesService).
 */
@Injectable()
export class CumpleanosService {
  private readonly logger = new Logger(CumpleanosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
  ) {}

  @Cron('0 10 * * *', { timeZone: 'America/Argentina/Buenos_Aires' })
  async procesarDelDia(): Promise<void> {
    // Primero los que quedaron de antes: los de hoy recién se intentan después.
    await this.reintentarFallidos();
    await this.enviarCuponesDelDia();
    await this.enviarRecordatorios();
  }

  async enviarCuponesDelDia(): Promise<void> {
    const config = await this.prisma.configuracionNegocio.findUnique({ where: { id: CONFIG_ID } });
    if (!config?.cumpleActivo) return;

    const hoy = hoyAr();
    const personas = await this.prisma.persona.findMany({
      where: { fechaNacimiento: { not: null }, mail: { not: null }, recibePromociones: true, aplicaDescuentoPersonal: false },
    });

    for (const persona of personas) {
      await this.enviarCupon(persona, hoy, config);
    }
  }

  /** Cupones que se crearon pero cuyo mail no salió, mientras todavía sirvan. */
  async reintentarFallidos(): Promise<void> {
    const config = await this.prisma.configuracionNegocio.findUnique({ where: { id: CONFIG_ID } });
    if (!config?.cumpleActivo) return;

    const ahora = new Date();
    const cupones = await this.prisma.cupon.findMany({
      where: {
        origen: 'CUMPLEANOS',
        activo: true,
        mailEnviadoEn: null,
        vigenteDesde: { lte: ahora },
        vigenteHasta: { gte: ahora },
        turnos: { none: { estado: { not: 'CANCELADO' } } },
        persona: { recibePromociones: true, mail: { not: null }, aplicaDescuentoPersonal: false },
      },
      include: { persona: true },
    });
    for (const cupon of cupones) {
      await this.mandarMail(cupon, cupon.persona!, config, 'regalo');
    }
  }

  /**
   * Botón "Reenviar" del panel. Manda el último mail que le correspondía: el
   * recordatorio si ya se había intentado, si no el regalo.
   */
  async reenviar(idCupon: number): Promise<{ tipo: TipoMail }> {
    const cupon = await this.prisma.cupon.findUnique({
      where: { idCupon },
      include: { persona: true, turnos: { where: { estado: { not: 'CANCELADO' } }, select: { idTurno: true } } },
    });
    if (!cupon || cupon.origen !== 'CUMPLEANOS' || !cupon.persona) throw new NotFoundException('Ese cupón de cumpleaños no existe.');
    if (cupon.turnos.length > 0) throw new BadRequestException('El cliente ya usó este cupón.');
    if (!cupon.activo) throw new BadRequestException('El cupón está pausado: reactivalo antes de mandarlo.');
    if (cupon.vigenteHasta < new Date()) throw new BadRequestException('El cupón ya venció.');
    if (!cupon.persona.mail) throw new BadRequestException('El cliente no tiene email cargado.');
    if (!cupon.persona.recibePromociones) throw new BadRequestException('El cliente eligió no recibir promociones.');

    const config = await this.prisma.configuracionNegocio.findUnique({ where: { id: CONFIG_ID } });
    if (!config) throw new NotFoundException('Falta la configuración del negocio.');
    const tipo: TipoMail = cupon.mailEnviadoEn && (cupon.recordatorioEnviadoEn || cupon.recordatorioFalloEn) ? 'recordatorio' : 'regalo';
    if (!(await this.mandarMail(cupon, cupon.persona, config, tipo))) {
      throw new ServiceUnavailableException('El mail no se pudo mandar. Probá de nuevo en un rato.');
    }
    return { tipo };
  }

  /**
   * Al reservar online el mismo día del cumple. Si ya tenía el cupón de este
   * año no hace nada, así que no importa si el proceso diario corrió o no.
   * Nunca tira error: el turno ya quedó reservado.
   */
  async enviarCuponSiCumpleHoy(persona: Persona): Promise<void> {
    if (!persona.fechaNacimiento || !persona.mail || !persona.recibePromociones || persona.aplicaDescuentoPersonal) return;
    const hoy = hoyAr();
    if (proximoCumple(persona.fechaNacimiento, hoy).getTime() !== hoy.getTime()) return;

    try {
      const config = await this.prisma.configuracionNegocio.findUnique({ where: { id: CONFIG_ID } });
      if (config?.cumpleActivo) await this.enviarCupon(persona, hoy, config);
    } catch (err) {
      this.logger.error(`Fallo con el cupón de cumpleaños de la persona ${persona.idPersona}: ${err}`);
    }
  }

  /**
   * Aviso de que el cupón vence: a los que no lo usaron, cuando le quedan
   * cumpleDiasRecordatorio días (o menos, si el proceso no corrió algún
   * día). Uno solo por cupón; no al que lo recibió hoy mismo.
   */
  async enviarRecordatorios(): Promise<void> {
    const config = await this.prisma.configuracionNegocio.findUnique({ where: { id: CONFIG_ID } });
    if (!config?.cumpleActivo || config.cumpleDiasRecordatorio <= 0) return;

    const ahora = new Date();
    const hoy = hoyAr();
    const limite = finDiaAr(sumarDias(hoy, config.cumpleDiasRecordatorio));
    const cupones = await this.prisma.cupon.findMany({
      where: {
        origen: 'CUMPLEANOS',
        activo: true,
        recordatorioEnviadoEn: null,
        vigenteDesde: { lte: ahora },
        vigenteHasta: { gte: ahora, lte: limite },
        mailEnviadoEn: { lt: inicioDiaAr(hoy) },
        turnos: { none: { estado: { not: 'CANCELADO' } } },
        persona: { recibePromociones: true, mail: { not: null } },
      },
      include: { persona: true },
    });

    for (const cupon of cupones) {
      await this.mandarMail(cupon, cupon.persona!, config, 'recordatorio');
    }
  }

  /** Cumpleaños de hoy y de los próximos `dias` días, para el Dashboard (con el cupón si ya se generó). */
  async proximos(dias = 7): Promise<CumpleanosProximo[]> {
    const hoy = hoyAr();
    const limite = sumarDias(hoy, dias);
    const personas = await this.prisma.persona.findMany({
      where: { fechaNacimiento: { not: null } },
      include: {
        cupones: {
          where: { origen: 'CUMPLEANOS' },
          include: { turnos: { where: { estado: { not: 'CANCELADO' } }, select: { idTurno: true } } },
        },
      },
    });

    return personas
      .map((p) => ({ p, cumple: proximoCumple(p.fechaNacimiento!, hoy) }))
      .filter(({ cumple }) => cumple <= limite)
      .sort((a, b) => a.cumple.getTime() - b.cumple.getTime())
      .map(({ p, cumple }) => {
        const cupon = p.cupones.find((c) => c.anioCumpleanos === cumple.getUTCFullYear());
        return {
          idPersona: p.idPersona,
          nombre: p.nombre,
          apellido: p.apellido,
          telefono: p.telefono,
          mail: p.mail,
          fecha: cumple.toISOString().slice(0, 10),
          edad: cumple.getUTCFullYear() - p.fechaNacimiento!.getUTCFullYear(),
          esHoy: cumple.getTime() === hoy.getTime(),
          recibePromociones: p.recibePromociones,
          cupon: cupon
            ? {
                codigo: cupon.codigo,
                descuentoPorcentaje: Number(cupon.descuentoPorcentaje),
                hasta: diaMes(diaCalendarioAr(cupon.vigenteHasta)),
                usado: cupon.turnos.length > 0,
              }
            : null,
        };
      });
  }

  // ─── Baja de promociones (link de los mails) ───

  async getPreferencia(token: string): Promise<PreferenciaPromociones> {
    const persona = await this.personaDesdeToken(token);
    return { nombre: persona.nombre, recibePromociones: persona.recibePromociones };
  }

  async setPreferencia(token: string, recibePromociones: boolean): Promise<PreferenciaPromociones> {
    const persona = await this.personaDesdeToken(token);
    const actualizada = await this.prisma.persona.update({
      where: { idPersona: persona.idPersona },
      data: { recibePromociones },
    });
    return { nombre: actualizada.nombre, recibePromociones: actualizada.recibePromociones };
  }

  // ─── Internos ───

  /** Crea el cupón de este año y lo manda, si hoy corresponde y todavía no lo tiene. No tira error. */
  private async enviarCupon(persona: Persona, hoy: Date, config: ConfiguracionNegocio): Promise<void> {
    const envio = envioCorrespondiente(persona.fechaNacimiento!, hoy, config.cumpleDiasAnticipacion, config.cumpleDiasValidez);
    if (!envio) return;

    try {
      const cupon = await this.crearCupon(persona, envio, Number(config.cumpleDescuentoPorcentaje));
      if (!cupon) return; // ya tenía el de este año

      await this.mandarMail(cupon, persona, config, 'regalo');
    } catch (err) {
      this.logger.error(`Fallo con el cupón de cumpleaños de la persona ${persona.idPersona}: ${err}`);
    }
  }

  /** Manda el mail y deja registrado si salió o falló, para el panel y para reintentarlo. No tira error. */
  private async mandarMail(cupon: Cupon, persona: Persona, config: ConfiguracionNegocio, tipo: TipoMail): Promise<boolean> {
    const recordatorio = tipo === 'recordatorio';
    try {
      const enviado = await this.mailService
        .sendCuponCumpleanos(persona.mail!, {
          nombreCliente: persona.nombre,
          codigo: cupon.codigo,
          descuentoPorcentaje: Number(cupon.descuentoPorcentaje),
          fechaCumple: diaMes(cumpleDelCupon(persona.fechaNacimiento, cupon.anioCumpleanos)),
          hasta: diaMes(diaCalendarioAr(cupon.vigenteHasta)),
          reservarUrl: this.urlReservar(cupon.codigo),
          bajaUrl: this.urlBajaDe(persona.idPersona),
          nombreNegocio: config.nombre,
          logoUrl: config.logoUrl,
          colorPrimario: config.colorPrimario,
          recordatorio,
        })
        .catch((err) => {
          this.logger.error(`Fallo el mail (${tipo}) del cupón de cumpleaños ${cupon.idCupon}: ${err}`);
          return false;
        });

      const ahora = new Date();
      await this.prisma.cupon.update({
        where: { idCupon: cupon.idCupon },
        data: recordatorio
          ? enviado
            ? { recordatorioEnviadoEn: ahora, recordatorioFalloEn: null }
            : { recordatorioFalloEn: ahora }
          : enviado
            ? { mailEnviadoEn: ahora, mailFalloEn: null }
            : { mailFalloEn: ahora },
      });
      return enviado;
    } catch (err) {
      this.logger.error(`Fallo con el cupón de cumpleaños ${cupon.idCupon}: ${err}`);
      return false;
    }
  }

  /** null si ya existía el cupón de ese año (o lo creó otra corrida al mismo tiempo). */
  private async crearCupon(
    persona: { idPersona: number; nombre: string },
    envio: { cumple: Date; desde: Date; hasta: Date },
    descuentoPorcentaje: number,
  ): Promise<Cupon | null> {
    const anio = envio.cumple.getUTCFullYear();
    const existente = await this.prisma.cupon.findUnique({
      where: { idPersona_anioCumpleanos: { idPersona: persona.idPersona, anioCumpleanos: anio } },
    });
    if (existente) return null;

    for (let intento = 0; intento < 5; intento++) {
      try {
        return await this.prisma.cupon.create({
          data: {
            codigo: codigoCumple(persona.nombre, () => this.azar()),
            descripcion: `Cumpleaños ${diaMes(envio.cumple)}`,
            descuentoPorcentaje,
            vigenteDesde: inicioDiaAr(envio.desde),
            vigenteHasta: finDiaAr(envio.hasta),
            usosMaximos: 1,
            origen: 'CUMPLEANOS',
            idPersona: persona.idPersona,
            anioCumpleanos: anio,
          },
        });
      } catch (err) {
        if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
        // El índice que chocó viene como lista de campos o como nombre, según la versión.
        if (String(err.meta?.target ?? '').toLowerCase().includes('persona')) return null; // otra corrida ya lo creó
        // Si chocó el código (muy raro), se prueba con otro.
      }
    }
    throw new Error('No se pudo generar un código de cupón único');
  }

  private azar(): string {
    return Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join('');
  }

  private urlReservar(codigo: string): string {
    const base = (this.configService.get<string>('FRONTEND_URL') ?? '').replace(/\/+$/, '');
    return `${base}/reservar?cupon=${encodeURIComponent(codigo)}`;
  }

  private urlBajaDe(idPersona: number): string | null {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL');
    const secreto = this.configService.get<string>('JWT_SECRET');
    return frontendUrl && secreto ? urlBaja(frontendUrl, idPersona, secreto) : null;
  }

  private async personaDesdeToken(token: string) {
    const secreto = this.configService.get<string>('JWT_SECRET');
    const id = secreto ? verificarTokenBaja(token, secreto) : null;
    const persona = id ? await this.prisma.persona.findUnique({ where: { idPersona: id } }) : null;
    if (!persona) throw new NotFoundException('El link no es válido');
    return persona;
  }
}
