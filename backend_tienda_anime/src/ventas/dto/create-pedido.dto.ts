import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsNumber,
  Min,
  ValidateNested,
} from 'class-validator';
import { CreateVentaItemDto } from './create-venta.dto';
import { MetodoPago } from '../entities/venta.entity';

export class CreatePedidoDto {
  @ApiProperty({ enum: MetodoPago, description: 'Método de pago del pedido.' })
  @IsEnum(MetodoPago, { message: 'El método de pago no es válido' })
  metodoPago: MetodoPago;

  @ApiProperty({
    example: 30,
    minimum: 0,
    description: 'Monto recibido, en bolivianos.',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  montoRecibido: number;

  @ApiProperty({
    example: 5,
    minimum: 0,
    description: 'Cambio entregado, en bolivianos.',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  cambio: number;

  @ApiProperty({
    type: () => CreateVentaItemDto,
    isArray: true,
    description: 'Productos y cantidades solicitados por el cliente.',
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'El pedido debe incluir al menos un producto' })
  @ValidateNested({ each: true })
  @Type(() => CreateVentaItemDto)
  items: CreateVentaItemDto[];
}
