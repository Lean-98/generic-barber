import { FidelizacionService } from './fidelizacion.service';
import { PrismaServiceMock } from '../../../test/mocks/prisma.service.mock';

describe('FidelizacionService', () => {
  let prisma: PrismaServiceMock;
  let service: FidelizacionService;
  const config = { fidelizacionActiva: true, fidelizacionVisitasRequeridas: 5, fidelizacionDescuentoPorcentaje: '50.00', fidelizacionFechaInicio: new Date('2026-01-01') };
  const persona = (idPersona: number, apellido: string) => ({ idPersona, nombre: 'X', apellido, telefono: null, recibePromociones: true });
  const turno = (p: object, dia: string, estado = 'COMPLETADO', motivos: (string | null)[] = [null]) => ({
    estado, fechaHoraInicio: new Date(`2026-${dia}T13:00:00.000Z`), persona: p, detalles: motivos.map((descuentoMotivo) => ({ descuentoMotivo })),
  });

  beforeEach(() => {
    prisma = new PrismaServiceMock();
    service = new FidelizacionService(prisma as any);
    prisma.configuracionNegocio.findUnique.mockResolvedValue(config);
  });

  it('should sort by how close they are and flag whose next visit has the descuento', async () => {
    const fede = persona(1, 'Gómez');
    const ana = persona(2, 'Alba');
    const leo = persona(3, 'Luna');
    prisma.turno.findMany.mockResolvedValue([
      ...['01-05', '02-05', '03-05', '04-05'].map((d) => turno(fede, d)),
      ...['01-06', '02-06', '03-06', '04-06'].map((d) => turno(ana, d)),
      turno(ana, '05-06', 'COMPLETADO', ['FIDELIZACION']),
      turno(leo, '06-01', 'COMPLETADO', [null, null]), // dos servicios que suman = dos visitas
      turno(fede, '12-20', 'CONFIRMADO'),
      turno(fede, '12-30', 'CONFIRMADO'),
    ]);

    const { regla, clientes } = await service.clientes();

    expect(regla).toEqual({ visitasRequeridas: 5, descuentoPorcentaje: 50 });
    expect(clientes.map((c) => [c.apellido, c.visitasEnCiclo, c.visitas, c.proximaConDescuento, c.descuentosUsados])).toEqual([
      ['Gómez', 4, 4, true, 0],
      ['Luna', 2, 2, false, 0],
      ['Alba', 0, 5, false, 1],
    ]);
    expect(clientes[0].ultimaVisita).toEqual(new Date('2026-04-05T13:00:00.000Z'));
    expect(clientes[0].proximoTurno).toEqual(new Date('2026-12-20T13:00:00.000Z'));
  });

  it('should not query when the programa is off', async () => {
    prisma.configuracionNegocio.findUnique.mockResolvedValue({ ...config, fidelizacionActiva: false });
    await expect(service.clientes()).resolves.toEqual({ regla: null, clientes: [] });
    expect(prisma.turno.findMany).not.toHaveBeenCalled();
  });

  it('should return null for a cliente without visitas', async () => {
    prisma.turno.findMany.mockResolvedValue([]);
    await expect(service.cliente(9)).resolves.toEqual({ regla: { visitasRequeridas: 5, descuentoPorcentaje: 50 }, cliente: null });
    expect(prisma.turno.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ idPersona: 9 }) }));
  });
});
