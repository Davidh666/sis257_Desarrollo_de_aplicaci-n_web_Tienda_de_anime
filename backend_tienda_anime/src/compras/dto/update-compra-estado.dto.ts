import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export class UpdateCompraEstadoDto {
  @ApiProperty({ enum: ['ANULADA'] })
  @IsIn(['ANULADA'])
  estado: 'ANULADA';
}
