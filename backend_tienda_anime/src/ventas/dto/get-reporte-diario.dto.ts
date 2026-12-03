import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, Matches } from 'class-validator';

export class GetReporteDiarioDto {
  @ApiPropertyOptional({
    example: '2026-12-01',
    description: 'Fecha inicial del reporte, en formato YYYY-MM-DD.',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  fechaInicio?: string;

  @ApiPropertyOptional({
    example: '2026-12-01',
    description: 'Fecha final del reporte, en formato YYYY-MM-DD.',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  fechaFin?: string;
}
