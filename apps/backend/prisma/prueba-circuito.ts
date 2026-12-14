/**
 * Prueba del circuito completo de club + cumpleaños con UN cliente y mails reales (SOLO DESARROLLO).
 *
 *   npm run prueba:circuito -- correo@ejemplo.com              corre la prueba y manda los mails a ese correo
 *   npm run prueba:circuito -- correo@ejemplo.com --sin-mails  lo mismo, sin mandar nada
 *   npm run prueba:circuito -- limpiar                         borra lo de la prueba y deja al cliente como estaba
 *
 * Usa el código real (reserva online, cierre del turno, cupón) y la
 * configuración que haya en Marca: no la modifica. Si el correo ya es de un
 * cliente, trabaja sobre ese, y al limpiar le devuelve su cumpleaños.
 * Solo le escribe a ese correo: no avisa al negocio ni toca Google Calendar.
 */
import 'dotenv/config';
import 'reflect-metadata';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import { hoyAr } from '../src/common/utils/fecha-ar.util';
import { normalizarEmail } from '../src/common/decorators/normalizar-texto.decorator';
import { CumpleanosService } from '../src/modules/cumpleanos/cumpleanos.service';
import { CuponesService } from '../src/modules/cupones/cupones.service';
import { FidelizacionService } from '../src/modules/fidelizacion/fidelizacion.service';
import { MailService } from '../src/modules/mail/mail.service';
import { TurnosService } from '../src/modules/turnos/turnos.service';

const prisma = new PrismaClient();
/** Así se reconocen los turnos de la prueba. */
const MARCA = 'Prueba del circuito (club y cumpleaños)';
// Fuera de /tmp, para que sobreviva a un reinicio; node_modules ya está en .gitignore.
const RESPALDO = join(__dirname, '..', 'node_modules', '.cache', 'prueba-circuito.json');
const DIA_MS = 86_400_000;
const VISITAS_DE_LA_PRUEBA = 3;

interface Respaldo {
  idPersona: number;
  creada: boolean;
  fechaNacimiento: string | null;
  anioCumpleanos: number;
}

let fallas = 0;
function verificar(texto: string, ok: boolean, detalle = ''): void {
  if (!ok) fallas++;
  console.log(`   ${ok ? '✔' : '✘'} ${texto}${!ok && detalle ? ` (${detalle})` : ''}`);
}
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

function verificarEntorno(): void {
  const url = process.env.DATABASE_URL ?? '';
  if (process.env.NODE_ENV === 'production' || !/@(localhost|127\.0\.0\.1|db|peluqueria-db)[:/]/.test(url)) {
    throw new Error('Este script es solo para la base de desarrollo (DATABASE_URL en localhost). No se tocó nada.');
  }
}

// ─── limpiar ───

async function limpiar(): Promise<void> {
  if (!existsSync(RESPALDO)) return console.log('No hay ninguna prueba para limpiar.');
  const r: Respaldo = JSON.parse(readFileSync(RESPALDO, 'utf8'));

  const turnos = await prisma.turno.findMany({ where: { idPersona: r.idPersona, observacion: MARCA }, select: { idTurno: true } });
  const ids = turnos.map((t) => t.idTurno);
  await prisma.$transaction([
    prisma.movimientoCaja.deleteMany({ where: { idTurno: { in: ids } } }),
    prisma.pago.deleteMany({ where: { idTurno: { in: ids } } }),
    prisma.turno.deleteMany({ where: { idTurno: { in: ids } } }),
    prisma.cupon.deleteMany({ where: { idPersona: r.idPersona, anioCumpleanos: r.anioCumpleanos } }),
  ]);

  const otrosTurnos = await prisma.turno.count({ where: { idPersona: r.idPersona } });
  if (r.creada && otrosTurnos === 0) {
    await prisma.persona.deleteMany({ where: { idPersona: r.idPersona } });
  } else {
    await prisma.persona.updateMany({
      where: { idPersona: r.idPersona },
      data: { fechaNacimiento: r.fechaNacimiento ? new Date(r.fechaNacimiento) : null },
    });
  }
  unlinkSync(RESPALDO);
  console.log(`Limpio: ${ids.length} turnos y el cupón de la prueba borrados; el cliente quedó como estaba.`);
}

// ─── la prueba ───

/** El mail real, pero solo hacia el correo de la prueba, y contando qué salió. */
function armarMail(config: ConfigService, correo: string, sinMails: boolean) {
  const mail = new MailService(config) as any;
  const enviados: { mail: string; ok: boolean }[] = [];
  const interceptar = (metodo: string, nombre: (opciones: any) => string) => {
    const original = mail[metodo].bind(mail);
    mail[metodo] = async (to: string, opciones: any) => {
      if (to !== correo) throw new Error(`La prueba solo le escribe a ${correo}`);
      const ok: boolean = sinMails ? true : await original(to, opciones).catch(() => false);
      enviados.push({ mail: nombre(opciones), ok });
      return ok;
    };
  };
  interceptar('enviarTurnoMail', (o) => o.subject);
  interceptar('sendCuponCumpleanos', (o) => (o.recordatorio ? 'Recordatorio del cupón' : 'Regalo de cumpleaños'));
  mail.sendAvisoNuevaReserva = async () => true; // al negocio no se le avisa
  return { mail: mail as MailService, enviados };
}

async function correr(correoIngresado: string, sinMails: boolean): Promise<void> {
  const correo = normalizarEmail(correoIngresado) as string;
  if (existsSync(RESPALDO)) await limpiar();

  const negocio = await prisma.configuracionNegocio.findUnique({ where: { id: 1 } });
  const N = negocio?.fidelizacionVisitasRequeridas ?? 0;
  if (!negocio?.fidelizacionActiva || negocio.fidelizacionDescuentoPorcentaje == null || N < VISITAS_DE_LA_PRUEBA) {
    throw new Error(`Activá el programa de fidelización en Marca, con ${VISITAS_DE_LA_PRUEBA} visitas o más.`);
  }
  if (!negocio.cumpleActivo) throw new Error('Activá el beneficio de cumpleaños en Marca.');
  const pctClub = Number(negocio.fidelizacionDescuentoPorcentaje);
  const pctCumple = Number(negocio.cumpleDescuentoPorcentaje);

  const servicio = await prisma.servicio.findFirst({ where: { vigente: true, cuentaParaFidelizacion: true }, orderBy: { idServicio: 'asc' } });
  const formaPago = await prisma.formaPago.findFirst({ where: { vigente: true } });
  if (!servicio || !formaPago) throw new Error('Hace falta un servicio que sume al club y una forma de pago vigente.');

  const config = new ConfigService();
  const { mail, enviados } = armarMail(config, correo, sinMails);
  const db = prisma as any;
  const cupones = new CuponesService(db);
  const cumpleanos = new CumpleanosService(db, mail, config);
  const calendar = { createEvent: async () => null, updateEvent: async () => undefined, deleteEvent: async () => undefined };
  const turnos = new TurnosService(db, calendar as any, mail, config, cupones, cumpleanos);
  const club = new FidelizacionService(db);

  // 0. El cliente: cumple hoy y le faltan 3 visitas para el descuento.
  const hoy = hoyAr();
  const anio = hoy.getUTCFullYear();
  const cumpleHoy = new Date(Date.UTC(anio - 30, hoy.getUTCMonth(), hoy.getUTCDate()));
  const existente = await prisma.persona.findUnique({ where: { mail: correo } });
  if (existente?.aplicaDescuentoPersonal) throw new Error('Ese cliente está marcado como empleado: no participa del club ni del cumpleaños.');
  if (existente && !existente.recibePromociones) throw new Error('Ese cliente eligió no recibir promociones: activalo en su ficha.');
  if (existente && (await prisma.cupon.count({ where: { idPersona: existente.idPersona, anioCumpleanos: anio } }))) {
    throw new Error(`Ese cliente ya tiene el cupón de cumpleaños de ${anio}: usá otro correo.`);
  }
  if (existente && (await prisma.turno.count({ where: { idPersona: existente.idPersona, estado: { in: ['PENDIENTE', 'CONFIRMADO', 'EN_PROCESO'] } } }))) {
    throw new Error('Ese cliente tiene turnos sin completar, que cambiarían la cuenta: completalos o cancelalos.');
  }
  const persona = existente ?? (await prisma.persona.create({ data: { nombre: 'Cliente', apellido: 'De Prueba', mail: correo } }));
  const respaldo: Respaldo = {
    idPersona: persona.idPersona,
    creada: !existente,
    fechaNacimiento: existente?.fechaNacimiento?.toISOString() ?? null,
    anioCumpleanos: anio,
  };
  mkdirSync(dirname(RESPALDO), { recursive: true });
  writeFileSync(RESPALDO, JSON.stringify(respaldo));
  await prisma.persona.update({ where: { idPersona: persona.idPersona }, data: { fechaNacimiento: cumpleHoy } });

  const avance = async () => (await club.cliente(persona.idPersona)).cliente;
  const faltan = (N - VISITAS_DE_LA_PRUEBA - ((await avance())?.visitasEnCiclo ?? 0) + N) % N;
  for (let i = 0; i < faltan; i++) {
    // Una por semana hacia atrás, pero nunca antes del inicio del programa: no sumarían.
    const desde = negocio.fidelizacionFechaInicio?.getTime() ?? 0;
    const inicio = new Date(Math.max(Date.now() - (i + 2) * 7 * DIA_MS, desde));
    await prisma.turno.create({
      data: {
        idPersona: persona.idPersona,
        fechaHoraInicio: inicio,
        fechaHoraFin: new Date(inicio.getTime() + servicio.duracionMinutos * 60_000),
        estado: 'COMPLETADO',
        observacion: MARCA,
        detalles: { create: { idServicio: servicio.idServicio, precioReal: servicio.precio } },
      },
    });
  }
  console.log(`\nCliente: ${persona.nombre} ${persona.apellido} <${correo}>${existente ? '' : ' (creado para la prueba)'}`);
  console.log(`Reglas de Marca: club cada ${N} visitas, ${pctClub}%; cumpleaños ${pctCumple}%.`);
  console.log('\n0. Preparación: cumple hoy');
  verificar(`Fidelización muestra ${N - 3} de ${N}`, ((await avance())?.visitasEnCiclo ?? 0) === N - 3);

  // Reserva por la web en el primer horario libre y completa el turno, como en el panel.
  const visita = async (codigoCupon?: string) => {
    const slot = await primerHorarioLibre(turnos, servicio.idServicio);
    const desdeMail = enviados.length;
    const turno = await turnos.reservarPublica({
      email: correo,
      fechaHoraInicio: slot,
      servicios: [{ idServicio: servicio.idServicio }],
      idFormaPagoPreferida: formaPago.idFormaPago,
      observacion: MARCA,
      codigoCupon,
    });
    for (const m of enviados.slice(desdeMail)) verificar(`Mail "${m.mail}"`, m.ok, 'no salió');
    await turnos.iniciarAtencion(turno.idTurno);
    await turnos.finalizar(turno.idTurno);
    // Al pasado: si no, en el panel la "última visita" quedaría en el futuro y ocuparía la agenda.
    const inicio = new Date(Date.now() - 3_600_000);
    await prisma.turno.update({
      where: { idTurno: turno.idTurno },
      data: { fechaHoraInicio: inicio, fechaHoraFin: new Date(inicio.getTime() + servicio.duracionMinutos * 60_000) },
    });
    const [detalle] = (await turnos.findOne(turno.idTurno)).detalles;
    await esperar(sinMails ? 0 : 1_000); // Resend limita los envíos por segundo
    return { pct: Number(detalle.descuentoPorcentaje), motivo: detalle.descuentoMotivo as string | null };
  };
  const buscarCupon = () => prisma.cupon.findFirst({ where: { idPersona: persona.idPersona, anioCumpleanos: anio } });

  console.log('\n1. Reserva por la web el día de su cumpleaños');
  const v1 = await visita();
  const cupon = await buscarCupon();
  if (!cupon) throw new Error('No se generó el cupón de cumpleaños.');
  verificar(`Se generó el cupón ${cupon.codigo}, del ${pctCumple}%`, Number(cupon.descuentoPorcentaje) === pctCumple);
  verificar('El panel muestra el regalo como enviado', !!cupon.mailEnviadoEn);
  verificar('Esta visita no tiene descuento', v1.pct === 0, `${v1.pct}%`);
  verificar(`Fidelización muestra ${N - 2} de ${N}`, (await avance())?.visitasEnCiclo === N - 2);

  if (cupon.mailEnviadoEn) {
    console.log('\n2. Recordatorio de que el cupón vence');
    // Se pide como desde el botón "Reenviar": la tarea diaria lo mandaría también a otros clientes.
    await prisma.cupon.update({ where: { idCupon: cupon.idCupon }, data: { recordatorioFalloEn: new Date() } });
    const { tipo } = await cumpleanos.reenviar(cupon.idCupon);
    verificar('Mail "Recordatorio del cupón"', tipo === 'recordatorio' && !!(await buscarCupon())?.recordatorioEnviadoEn);
    await esperar(sinMails ? 0 : 1_000);
  } else {
    console.log('\n2. Recordatorio: se saltea, porque el regalo no salió');
  }

  console.log('\n3. Reserva usando el cupón');
  const v2 = await visita(cupon.codigo);
  verificar(`Descuento del ${pctCumple}% por el cupón`, v2.pct === pctCumple && v2.motivo === 'CUPON', `${v2.pct}% ${v2.motivo}`);
  const otraVez = await cupones.validarParaReserva(cupon.codigo, correo);
  verificar('El cupón no se puede usar dos veces', !otraVez.valido);
  const club4 = await avance();
  verificar(`Fidelización muestra ${N - 1} de ${N} y "Próxima visita con descuento"`, club4?.visitasEnCiclo === N - 1 && club4.proximaConDescuento);

  console.log(`\n4. Visita ${N}: la del descuento del club`);
  const v3 = await visita();
  verificar(`Descuento del ${pctClub}% por el club, aplicado solo`, v3.pct === pctClub && v3.motivo === 'FIDELIZACION', `${v3.pct}% ${v3.motivo}`);
  const final = await avance();
  verificar(`Fidelización vuelve a 0 de ${N}`, final?.visitasEnCiclo === 0);

  const ok = enviados.filter((m) => m.ok).length;
  console.log(`\n${fallas ? `✘ ${fallas} controles fallaron.` : '✔ Todo el circuito funcionó.'}`);
  if (sinMails) console.log('No se mandó ningún mail (--sin-mails).');
  else console.log(`Mails aceptados por Resend: ${ok} de ${enviados.length}. Fijate también en Promociones y Spam.`);
  console.log('Los datos quedaron cargados para verlos en el panel. Para borrarlos: npm run prueba:circuito -- limpiar\n');
  if (fallas) process.exitCode = 1;
}

async function primerHorarioLibre(turnos: TurnosService, idServicio: number): Promise<string> {
  for (let i = 1; i <= 30; i++) {
    const dia = new Date(hoyAr().getTime() + i * DIA_MS).toISOString().slice(0, 10);
    const { slots } = await turnos.getDisponibilidad(dia, String(idServicio));
    if (slots.length) return slots[0];
  }
  throw new Error('No hay horarios libres en los próximos 30 días: revisá los horarios en Marca.');
}

async function main(): Promise<void> {
  verificarEntorno();
  const args = process.argv.slice(2);
  const correo = args.find((a) => a.includes('@'));
  if (args[0] === 'limpiar') await limpiar();
  else if (correo) await correr(correo, args.includes('--sin-mails'));
  else throw new Error('Uso: npm run prueba:circuito -- correo@ejemplo.com [--sin-mails]   |   npm run prueba:circuito -- limpiar');
}

main()
  .catch((err) => {
    console.error(`\n${err instanceof Error ? err.message : err}`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
