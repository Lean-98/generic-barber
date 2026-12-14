import { Controller, Get, Param, ParseIntPipe, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FidelizacionService } from './fidelizacion.service';

@ApiTags('Fidelización')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('fidelizacion/clientes')
export class FidelizacionController {
  constructor(private readonly fidelizacionService: FidelizacionService) {}

  @Get()
  @ApiOperation({ summary: 'Avance de cada cliente en el programa de fidelización, los más cercanos al descuento primero' })
  clientes() {
    return this.fidelizacionService.clientes();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Avance de un cliente en el programa de fidelización' })
  cliente(@Param('id', ParseIntPipe) id: number) {
    return this.fidelizacionService.cliente(id);
  }
}
