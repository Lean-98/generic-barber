import { BadRequestException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { CumpleanosService } from './cumpleanos.service';
import { generarTokenBaja } from './baja-promociones-token.util';
import { PrismaServiceMock } from '../../../test/mocks/prisma.service.mock';

describe('CumpleanosService', () => {
  let prisma: PrismaServiceMock;
  let mail: { sendCuponCumpleanos: jest.Mock };
  let service: CumpleanosService;
  const config = { get: (k: string) => ({ FRONTEND_URL: 'https://barber.test', JWT_SECRET: 'secreto' } as Record<string, string>)[k] };

  const persona = {
    idPersona: 5,
    nombre: 'Juan',
    apellido: 'Pérez',
    mail: 'juan@test.com',
    telefono: '3511234567',
    fechaNacimiento: new Date('1990-11-13T00:00:00.000Z'),
    recibePromociones: true,
    aplicaDescuentoPersonal: false,
  };
  const configNegocio = {
    cumpleActivo: true,
    cumpleDescuentoPorcentaje: '20',
    cumpleDiasAnticipacion: 3,
    cumpleDiasValidez: 7,
    cumpleDiasRecordatorio: 2,
    nombre: 'Authentic',
    logoUrl: null,
    colorPrimario: null,
  };

  beforeEach(() => {
    prisma = new PrismaServiceMock();
    mail = { sendCuponCumpleanos: jest.fn().mockResolvedValue(true) };
    service = new CumpleanosService(prisma as any, mail as any, config as any);
    // 10/11/2026 12:00 hora AR: el cumple del 13/11 entra hoy (3 días antes).
    jest.useFakeTimers({ now: new Date('2026-11-10T15:00:00.000Z') });
    prisma.configuracionNegocio.findUnique.mockResolvedValue(configNegocio);
    prisma.persona.findMany.mockResolvedValue([persona]);
    prisma.cupon.findUnique.mockResolvedValue(null);
    prisma.cupon.create.mockImplementation(({ data }) => Promise.resolve({ idCupon: 1, ...data }));
  });
  afterEach(() => jest.useRealTimers());

  it('should do nothing when the beneficio is off', async () => {
    prisma.configuracionNegocio.findUnique.mockResolvedValue({ ...configNegocio, cumpleActivo: false });
    await service.enviarCuponesDelDia();
    expect(prisma.persona.findMany).not.toHaveBeenCalled();
  });

  it('should only look at clientes with email, cumpleaños, promos accepted and not empleados', async () => {
    await service.enviarCuponesDelDia();
    expect(prisma.persona.findMany).toHaveBeenCalledWith({
      where: { fechaNacimiento: { not: null }, mail: { not: null }, recibePromociones: true, aplicaDescuentoPersonal: false },
    });
  });

  it('should create a personal cupón for the semana del cumple and mail it', async () => {
    await service.enviarCuponesDelDia();

    expect(prisma.cupon.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        codigo: expect.stringMatching(/^CUMPLE-JUAN-[A-Z0-9]{4}$/),
        descuentoPorcentaje: 20,
        vigenteDesde: new Date('2026-11-10T03:00:00.000Z'), // 10/11 00:00 AR
        vigenteHasta: new Date('2026-11-17T02:59:59.999Z'), // 16/11 23:59 AR
        usosMaximos: 1,
        origen: 'CUMPLEANOS',
        idPersona: 5,
        anioCumpleanos: 2026,
      }),
    });
    expect(mail.sendCuponCumpleanos).toHaveBeenCalledWith(
      'juan@test.com',
      expect.objectContaining({
        fechaCumple: '13/11',
        hasta: '16/11',
        reservarUrl: expect.stringMatching(/^https:\/\/barber\.test\/reservar\?cupon=CUMPLE-JUAN-/),
        bajaUrl: expect.stringMatching(/^https:\/\/barber\.test\/promociones\?token=5\./),
      }),
    );
  });

  it('should send it only once per year', async () => {
    prisma.cupon.findUnique.mockResolvedValue({ idCupon: 9 });
    await service.enviarCuponesDelDia();
    expect(prisma.cupon.create).not.toHaveBeenCalled();
    expect(mail.sendCuponCumpleanos).not.toHaveBeenCalled();
  });

  describe('enviarCuponSiCumpleHoy', () => {
    const cumpleHoy = { ...persona, fechaNacimiento: new Date('1990-11-10T00:00:00.000Z') } as any;

    it('should send the cupón right away when the cumple is today', async () => {
      await service.enviarCuponSiCumpleHoy(cumpleHoy);
      expect(mail.sendCuponCumpleanos).toHaveBeenCalledWith('juan@test.com', expect.objectContaining({ fechaCumple: '10/11', hasta: '13/11' }));
    });

    it('should not send it twice', async () => {
      prisma.cupon.findUnique.mockResolvedValue({ idCupon: 9 });
      await service.enviarCuponSiCumpleHoy(cumpleHoy);
      expect(mail.sendCuponCumpleanos).not.toHaveBeenCalled();
    });

    it.each([
      ['the cumple is another day', persona],
      ['promos were declined', { ...cumpleHoy, recibePromociones: false }],
      ['is an empleado', { ...cumpleHoy, aplicaDescuentoPersonal: true }],
      ['has no cumpleaños loaded', { ...cumpleHoy, fechaNacimiento: null }],
    ])('should do nothing when %s', async (_caso, p) => {
      await service.enviarCuponSiCumpleHoy(p as any);
      expect(prisma.cupon.create).not.toHaveBeenCalled();
    });

    it('should do nothing when the beneficio is off', async () => {
      prisma.configuracionNegocio.findUnique.mockResolvedValue({ ...configNegocio, cumpleActivo: false });
      await service.enviarCuponSiCumpleHoy(cumpleHoy);
      expect(prisma.cupon.create).not.toHaveBeenCalled();
    });

    it('should never throw (the turno is already booked)', async () => {
      prisma.configuracionNegocio.findUnique.mockRejectedValue(new Error('db'));
      await expect(service.enviarCuponSiCumpleHoy(cumpleHoy)).resolves.toBeUndefined();
    });
  });

  it('should list the cumpleaños of the next days with their cupón', async () => {
    prisma.persona.findMany.mockResolvedValue([
      { ...persona, cupones: [{ anioCumpleanos: 2026, codigo: 'CUMPLE-JUAN-AB12', descuentoPorcentaje: '20', vigenteHasta: new Date('2026-11-17T02:59:59.999Z'), turnos: [] }] },
      { ...persona, idPersona: 6, nombre: 'Lejos', fechaNacimiento: new Date('1990-12-25T00:00:00.000Z'), cupones: [] },
    ]);

    const lista = await service.proximos(7);

    expect(lista).toEqual([
      expect.objectContaining({
        idPersona: 5,
        fecha: '2026-11-13',
        edad: 36,
        esHoy: false,
        cupon: { codigo: 'CUMPLE-JUAN-AB12', descuentoPorcentaje: 20, hasta: '16/11', usado: false },
      }),
    ]);
  });

  describe('recordatorio de que vence', () => {
    const cuponPorVencer = {
      idCupon: 3,
      codigo: 'CUMPLE-JUAN-AB12',
      descuentoPorcentaje: '20',
      vigenteHasta: new Date('2026-11-12T02:59:59.999Z'), // 11/11 23:59 AR
      anioCumpleanos: 2026,
      persona,
    };

    it('should look for unused cupones that expire within the configured days', async () => {
      prisma.cupon.findMany.mockResolvedValue([]);
      await service.enviarRecordatorios();

      expect(prisma.cupon.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          origen: 'CUMPLEANOS',
          activo: true,
          recordatorioEnviadoEn: null,
          vigenteHasta: { gte: expect.any(Date), lte: new Date('2026-11-13T02:59:59.999Z') }, // hoy + 2 días
          mailEnviadoEn: { lt: new Date('2026-11-10T03:00:00.000Z') }, // ni sin mandar, ni el que se mandó hoy
          turnos: { none: { estado: { not: 'CANCELADO' } } },
          persona: { recibePromociones: true, mail: { not: null } },
        }),
        include: { persona: true },
      });
    });

    it('should send the reminder once and mark it', async () => {
      prisma.cupon.findMany.mockResolvedValue([cuponPorVencer]);
      prisma.cupon.update.mockResolvedValue({});

      await service.enviarRecordatorios();

      expect(mail.sendCuponCumpleanos).toHaveBeenCalledWith(
        'juan@test.com',
        expect.objectContaining({ recordatorio: true, hasta: '11/11', fechaCumple: '13/11', codigo: 'CUMPLE-JUAN-AB12' }),
      );
      expect(prisma.cupon.update).toHaveBeenCalledWith({ where: { idCupon: 3 }, data: { recordatorioEnviadoEn: expect.any(Date), recordatorioFalloEn: null } });
    });

    it('should record the failure if the mail did not go out (it retries the next day)', async () => {
      prisma.cupon.findMany.mockResolvedValue([cuponPorVencer]);
      mail.sendCuponCumpleanos.mockResolvedValue(false);

      await service.enviarRecordatorios();

      expect(prisma.cupon.update).toHaveBeenCalledWith({ where: { idCupon: 3 }, data: { recordatorioFalloEn: expect.any(Date) } });
    });

    it('should do nothing with 0 days or the beneficio off', async () => {
      prisma.configuracionNegocio.findUnique.mockResolvedValue({ ...configNegocio, cumpleDiasRecordatorio: 0 });
      await service.enviarRecordatorios();
      prisma.configuracionNegocio.findUnique.mockResolvedValue({ ...configNegocio, cumpleActivo: false });
      await service.enviarRecordatorios();
      expect(prisma.cupon.findMany).not.toHaveBeenCalled();
    });
  });

  describe('estado del mail de regalo', () => {
    it('should record when it went out', async () => {
      await service.enviarCuponesDelDia();
      expect(prisma.cupon.update).toHaveBeenCalledWith({ where: { idCupon: 1 }, data: { mailEnviadoEn: expect.any(Date), mailFalloEn: null } });
    });

    it.each([
      ['Resend rejects it', () => mail.sendCuponCumpleanos.mockResolvedValue(false)],
      ['the connection fails', () => mail.sendCuponCumpleanos.mockRejectedValue(new Error('red'))],
    ])('should record the failure when %s', async (_caso, fallar) => {
      fallar();
      await service.enviarCuponesDelDia();
      expect(prisma.cupon.update).toHaveBeenCalledWith({ where: { idCupon: 1 }, data: { mailFalloEn: expect.any(Date) } });
    });

    it('should retry the ones that did not go out, while they are still useful', async () => {
      prisma.cupon.findMany.mockResolvedValue([{ idCupon: 7, codigo: 'CUMPLE-JUAN-AB12', descuentoPorcentaje: '20', vigenteHasta: new Date('2026-11-17T02:59:59.999Z'), anioCumpleanos: 2026, persona }]);

      await service.reintentarFallidos();

      expect(prisma.cupon.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ mailEnviadoEn: null, activo: true, vigenteHasta: { gte: expect.any(Date) } }) }),
      );
      expect(mail.sendCuponCumpleanos).toHaveBeenCalledWith('juan@test.com', expect.objectContaining({ recordatorio: false, fechaCumple: '13/11', hasta: '16/11' }));
      expect(prisma.cupon.update).toHaveBeenCalledWith({ where: { idCupon: 7 }, data: { mailEnviadoEn: expect.any(Date), mailFalloEn: null } });
    });
  });

  describe('reenviar', () => {
    const cupon = {
      idCupon: 3, origen: 'CUMPLEANOS', activo: true, codigo: 'CUMPLE-JUAN-AB12', descuentoPorcentaje: '20', anioCumpleanos: 2026,
      vigenteHasta: new Date('2026-11-17T02:59:59.999Z'), mailEnviadoEn: new Date(), recordatorioEnviadoEn: null, recordatorioFalloEn: null, persona, turnos: [],
    };
    it.each([
      ['regalo', {}],
      ['recordatorio', { recordatorioEnviadoEn: new Date() }],
      ['recordatorio', { recordatorioFalloEn: new Date() }],
      ['regalo', { mailEnviadoEn: null, recordatorioFalloEn: new Date() }],
    ])('should send the %s again', async (tipo, extra) => {
      prisma.cupon.findUnique.mockResolvedValue({ ...cupon, ...extra });
      await expect(service.reenviar(3)).resolves.toEqual({ tipo });
      expect(mail.sendCuponCumpleanos).toHaveBeenCalledWith('juan@test.com', expect.objectContaining({ recordatorio: tipo === 'recordatorio' }));
    });

    it.each([
      ['was used', { turnos: [{ idTurno: 1 }] }],
      ['is paused', { activo: false }],
      ['expired', { vigenteHasta: new Date('2026-11-09T02:59:59.999Z') }],
      ['has no email', { persona: { ...persona, mail: null } }],
      ['declined promos', { persona: { ...persona, recibePromociones: false } }],
    ])('should refuse when it %s', async (_caso, extra) => {
      prisma.cupon.findUnique.mockResolvedValue({ ...cupon, ...extra });
      await expect(service.reenviar(3)).rejects.toThrow(BadRequestException);
      expect(mail.sendCuponCumpleanos).not.toHaveBeenCalled();
    });

    it('should not touch a cupón de promo', async () => {
      prisma.cupon.findUnique.mockResolvedValue({ ...cupon, origen: 'PROMO', persona: null });
      await expect(service.reenviar(3)).rejects.toThrow(NotFoundException);
    });

    it('should say so when the mail fails', async () => {
      prisma.cupon.findUnique.mockResolvedValue(cupon);
      mail.sendCuponCumpleanos.mockResolvedValue(false);
      await expect(service.reenviar(3)).rejects.toThrow(ServiceUnavailableException);
    });
  });

  describe('baja de promociones', () => {
    it('should turn promos off with a valid link', async () => {
      prisma.persona.findUnique.mockResolvedValue(persona);
      prisma.persona.update.mockResolvedValue({ ...persona, recibePromociones: false });

      await expect(service.setPreferencia(generarTokenBaja(5, 'secreto'), false)).resolves.toEqual({ nombre: 'Juan', recibePromociones: false });
      expect(prisma.persona.update).toHaveBeenCalledWith({ where: { idPersona: 5 }, data: { recibePromociones: false } });
    });

    it('should reject an invalid link', async () => {
      await expect(service.getPreferencia('5.trucho')).rejects.toThrow(NotFoundException);
    });
  });
});
