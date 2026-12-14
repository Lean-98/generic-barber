import { Module } from '@nestjs/common';
import { FidelizacionController } from './fidelizacion.controller';
import { FidelizacionService } from './fidelizacion.service';

@Module({
  controllers: [FidelizacionController],
  providers: [FidelizacionService],
})
export class FidelizacionModule {}
