import {
  Body,
  ClassSerializerInterceptor,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseInterceptors,
} from '@nestjs/common';
import type { Request } from 'express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Usuario } from '../usuarios/entities/usuario.entity';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateCompraDto } from './dto/create-compra.dto';
import { UpdateCompraEstadoDto } from './dto/update-compra-estado.dto';
import { ComprasService } from './compras.service';

type AuthenticatedRequest = Request & { user: Usuario };

@ApiTags('Compras')
@ApiBearerAuth('access-token')
@Controller('compras')
@UseInterceptors(ClassSerializerInterceptor)
@Roles('ADMINISTRADOR', 'VENDEDOR')
export class ComprasController {
  constructor(private readonly comprasService: ComprasService) {}

  @Post()
  @ApiOperation({ summary: 'Registrar compra de inventario y aumentar stock' })
  create(
    @Body() dto: CreateCompraDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.comprasService.create(dto, request.user.id);
  }

  @Get()
  @ApiOperation({ summary: 'Listar compras con proveedor, usuario y productos' })
  findAll() {
    return this.comprasService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar compra y sus detalles' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.comprasService.findOne(id);
  }

  @Patch(':id/estado')
  @Roles('ADMINISTRADOR')
  @ApiOperation({ summary: 'Anular una compra y descontar el stock ingresado' })
  updateEstado(
    @Param('id', ParseIntPipe) id: number,
    @Body() _dto: UpdateCompraEstadoDto,
  ) {
    return this.comprasService.cancel(id);
  }
}
