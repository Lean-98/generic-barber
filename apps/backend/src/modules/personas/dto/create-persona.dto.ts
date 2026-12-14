import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsEmail, IsDateString, IsDate, IsNotEmpty, IsBoolean } from 'class-validator';
import { Type } from 'class-transformer';
import { IsTelefono } from '../../../common/decorators/is-telefono.decorator';
import { NormalizarEmail, Recortar } from '../../../common/decorators/normalizar-texto.decorator';

export class CreatePersonaDto {
  @ApiProperty({ description: 'Nombre del cliente', example: 'Juan' })
  @Recortar()
  @IsString()
  @IsNotEmpty()
  nombre: string;

  @ApiProperty({ description: 'Apellido del cliente', example: 'Pérez' })
  @Recortar()
  @IsString()
  @IsNotEmpty()
  apellido: string;

  @ApiPropertyOptional({ description: 'Email del cliente', example: 'juan@example.com' })
  @NormalizarEmail()
  @IsEmail()
  @IsOptional()
  mail?: string;

  @ApiPropertyOptional({ description: 'Teléfono del cliente', example: '3511234567' })
  // Se guarda solo con dígitos (ver IsTelefono)
  @IsTelefono()
  telefono?: string;

  @ApiPropertyOptional({ description: 'Fecha de nacimiento', example: '1990-05-15' })
  @IsDateString()
  @IsOptional()
  fechaNacimiento?: string;

  @ApiPropertyOptional({ description: 'Instagram del cliente', example: '@juan_perez' })
  @IsString()
  @IsOptional()
  instagram?: string;

  @ApiPropertyOptional({ description: 'Si aplica el descuento de personal al reservarle un turno', example: false })
  @IsBoolean()
  @IsOptional()
  @Type(() => Boolean)
  aplicaDescuentoPersonal?: boolean;

  @ApiPropertyOptional({ description: 'Si acepta recibir promociones y beneficios por email (ej. el cupón de cumpleaños)', example: true })
  @IsBoolean()
  @IsOptional()
  @Type(() => Boolean)
  recibePromociones?: boolean;
}
