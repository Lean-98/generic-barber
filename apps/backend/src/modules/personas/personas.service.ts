import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Persona, Prisma } from '@prisma/client';
import { CreatePersonaDto } from './dto/create-persona.dto';
import { UpdatePersonaDto } from './dto/update-persona.dto';
import { PaginatedResult, paginar } from '../../common/interfaces/paginated-result.interface';
import { hoyAr } from '../../common/utils/fecha-ar.util';
import { EDAD_MINIMA_PANEL, parsearFechaNacimiento } from '../../common/utils/fecha-nacimiento.util';

@Injectable()
export class PersonasService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreatePersonaDto): Promise<Persona> {
    return this.prisma.persona.create({
      data: {
        nombre: data.nombre,
        apellido: data.apellido,
        mail: data.mail,
        telefono: data.telefono,
        fechaNacimiento: data.fechaNacimiento ? parsearFechaNacimiento(data.fechaNacimiento.slice(0, 10), EDAD_MINIMA_PANEL) : undefined,
        instagram: data.instagram,
        aplicaDescuentoPersonal: data.aplicaDescuentoPersonal ?? false,
        recibePromociones: data.recibePromociones ?? true,
      },
    });
  }

  async findAll(page = 1, limit = 20): Promise<PaginatedResult<Persona>> {
    const [data, total] = await Promise.all([
      this.prisma.persona.findMany({
        orderBy: { apellido: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.persona.count(),
    ]);
    return paginar(data, total, page, limit);
  }

  /**
   * Clientes que cumplen años en el mes (1-12; por defecto el actual, hora
   * Argentina), ordenados por día. Prisma no filtra por mes de una fecha,
   * así que se filtra acá: es una lista chica (solo id y fecha).
   */
  async cumplenEnMes(mes?: number, page = 1, limit = 20): Promise<PaginatedResult<Persona>> {
    const mesBuscado = (mes ?? hoyAr().getUTCMonth() + 1) - 1;
    const candidatos = await this.prisma.persona.findMany({
      where: { fechaNacimiento: { not: null } },
      select: { idPersona: true, fechaNacimiento: true, apellido: true },
    });
    const ids = candidatos
      .filter((p) => p.fechaNacimiento!.getUTCMonth() === mesBuscado)
      .sort((a, b) => a.fechaNacimiento!.getUTCDate() - b.fechaNacimiento!.getUTCDate() || a.apellido.localeCompare(b.apellido))
      .map((p) => p.idPersona);

    const pagina = ids.slice((page - 1) * limit, page * limit);
    const personas = await this.prisma.persona.findMany({ where: { idPersona: { in: pagina } } });
    const orden = new Map(pagina.map((id, i) => [id, i]));
    personas.sort((a, b) => orden.get(a.idPersona)! - orden.get(b.idPersona)!);
    return paginar(personas, ids.length, page, limit);
  }

  async findOne(id: number): Promise<Persona> {
    const persona = await this.prisma.persona.findUnique({
      where: { idPersona: id },
    });

    if (!persona) {
      throw new NotFoundException(`Persona con id ${id} no encontrada`);
    }

    return persona;
  }

  async update(id: number, data: UpdatePersonaDto): Promise<Persona> {
    const actual = await this.findOne(id);

    // El panel manda siempre el formulario entero: la fecha se valida solo si
    // cambió, para que una vieja mal cargada no impida editar, por ejemplo, el
    // teléfono.
    const fecha = data.fechaNacimiento?.slice(0, 10);
    const cambioFecha = !!fecha && fecha !== actual.fechaNacimiento?.toISOString().slice(0, 10);

    return this.prisma.persona.update({
      where: { idPersona: id },
      data: {
        nombre: data.nombre,
        apellido: data.apellido,
        mail: data.mail,
        telefono: data.telefono,
        fechaNacimiento: cambioFecha ? parsearFechaNacimiento(fecha, EDAD_MINIMA_PANEL) : undefined,
        instagram: data.instagram,
        aplicaDescuentoPersonal: data.aplicaDescuentoPersonal,
        recibePromociones: data.recibePromociones,
      },
    });
  }

  async remove(id: number): Promise<Persona> {
    await this.findOne(id);

    // Soft delete: marcar como no vigente (si tuviéramos campo vigente)
    // Por ahora, como no hay campo vigente en Persona, hacemos hard delete
    // Pero podríamos agregar un campo activo en el futuro
    return this.prisma.persona.delete({
      where: { idPersona: id },
    });
  }

  async searchByName(query: string, page = 1, limit = 20): Promise<PaginatedResult<Persona>> {
    const digitosBusqueda = query.replace(/\D/g, '').replace(/^0+/, '');
    const where: Prisma.PersonaWhereInput = {
      OR: [
        { nombre: { contains: query, mode: 'insensitive' } },
        { apellido: { contains: query, mode: 'insensitive' } },
        { mail: { contains: query, mode: 'insensitive' } },
        { telefono: { contains: query, mode: 'insensitive' } },
        // Los teléfonos se guardan solo con dígitos: "351 339-3667" tiene que
        // encontrar "3513393667".
        ...(digitosBusqueda.length >= 3 ? [{ telefono: { contains: digitosBusqueda } }] : []),
      ],
    };
    const [data, total] = await Promise.all([
      this.prisma.persona.findMany({
        where,
        orderBy: { apellido: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.persona.count({ where }),
    ]);
    return paginar(data, total, page, limit);
  }

  async findByInstagram(instagram: string): Promise<Persona | null> {
    return this.prisma.persona.findFirst({
      where: { instagram: { equals: instagram, mode: 'insensitive' } },
    });
  }

  async findTurnos(id: number): Promise<any[]> {
    await this.findOne(id);

    return this.prisma.turno.findMany({
      where: { idPersona: id },
      orderBy: { fechaHoraInicio: 'desc' },
      include: {
        detalles: {
          include: {
            servicio: true,
          },
        },
        pagos: true,
      },
    });
  }
}
