import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsNotEmpty,
  IsPositive,
  Min,
  ValidateNested,
} from 'class-validator';
import { MetodoPago } from '../entities/venta.entity';

export class CreateVentaItemDto {
  @ApiProperty({ example: 12, description: 'ID del producto.' })
  @Type(() => Number)
  @IsInt({ message: 'El ID del producto debe ser un número entero' })
  @IsPositive()
  productoId: number;

  @ApiProperty({ example: 2, minimum: 1, description: 'Unidades solicitadas.' })
  @Type(() => Number)
  @IsInt({ message: 'La cantidad debe ser un número entero' })
  @IsPositive({ message: 'La cantidad debe ser mayor a cero' })
  cantidad: number;
}

export class CreateVentaDto {
  @ApiProperty({ example: 3, description: 'ID del usuario con rol CLIENTE.' })
  @Type(() => Number)
  @IsInt({ message: 'El ID del cliente debe ser un número entero' })
  @IsPositive()
  @IsNotEmpty({ message: 'El cliente es obligatorio' })
  clienteId: number;

  @ApiProperty({ enum: MetodoPago, description: 'Método de pago de la venta.' })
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
    description: 'Productos y cantidades; los precios se resuelven en el servidor.',
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'La venta debe incluir al menos un producto' })
  @ValidateNested({ each: true })
  @Type(() => CreateVentaItemDto)
  items: CreateVentaItemDto[];
}
