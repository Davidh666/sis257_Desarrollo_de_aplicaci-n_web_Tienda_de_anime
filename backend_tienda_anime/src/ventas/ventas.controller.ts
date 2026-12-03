import {
  ClassSerializerInterceptor,
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseInterceptors,
  Req,
  Query,
} from '@nestjs/common';
import type { Request } from 'express';
import { VentasService } from './ventas.service';
import { CreateVentaDto } from './dto/create-venta.dto';
import { CreatePedidoDto } from './dto/create-pedido.dto';
import { GetReporteDiarioDto } from './dto/get-reporte-diario.dto';
import { UpdateVentaDto } from './dto/update-venta.dto';
import { UpdateVentaEstadoDto } from './dto/update-venta-estado.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import type { Usuario } from '../usuarios/entities/usuario.entity';
import { Venta } from './entities/venta.entity';
import { DetalleVenta } from '../detalle_ventas/entities/detalle_venta.entity';
import { Producto } from '../productos/entities/producto.entity';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

type AuthenticatedRequest = Request & { user: Usuario };

@ApiTags('Ventas')
@ApiBearerAuth('access-token')
@Controller('ventas')
@UseInterceptors(ClassSerializerInterceptor)
@Roles('ADMINISTRADOR', 'VENDEDOR')
export class VentasController {
  constructor(private readonly ventasService: VentasService) {}

  @Post()
  @ApiOperation({
    summary: 'Registrar una venta usando precios y stock del servidor',
  })
  @ApiResponse({ status: 201, description: 'Venta y detalles registrados.' })
  @ApiResponse({ status: 400, description: 'Stock insuficiente o solicitud inválida.' })
  @ApiResponse({ status: 404, description: 'Cliente o producto no disponible.' })
  async create(
    @Body() createVentaDto: CreateVentaDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const venta = await this.ventasService.create(
      createVentaDto,
      request.user.id,
    );
    return this.forSalesRole(venta, request.user.rol);
  }

  @Get()
  @Roles('ADMINISTRADOR', 'VENDEDOR', 'CLIENTE')
  @ApiOperation({
    summary: 'Listar ventas; los vendedores solo ven las propias',
  })
  @ApiResponse({ status: 200, description: 'Lista de ventas.' })
  async findAll(@Req() request: AuthenticatedRequest) {
    const ventas = await this.ventasService.findAll(
      request.user.id,
      request.user.rol,
    );
    return request.user.rol === 'ADMINISTRADOR'
      ? ventas
      : ventas.map((venta) => this.withoutCosts(venta));
  }

  @Get('reporte-diario')
  @Roles('ADMINISTRADOR')
  @ApiOperation({
    summary: 'Obtener resumen diario e historial detallado de ventas confirmadas',
  })
  @ApiResponse({ status: 200, description: 'Reporte diario de ventas.' })
  @ApiResponse({ status: 400, description: 'El rango de fechas no es válido.' })
  reporteDiario(@Query() query: GetReporteDiarioDto) {
    return this.ventasService.reporteDiario(query);
  }

  @Post('pedidos')
  @Roles('CLIENTE')
  @ApiOperation({
    summary: 'Crear un pedido pendiente como cliente autenticado',
  })
  @ApiResponse({
    status: 201,
    description: 'Pedido creado y stock reservado.',
  })
  @ApiResponse({ status: 400, description: 'Stock insuficiente.' })
  @ApiResponse({ status: 404, description: 'Producto no disponible.' })
  async createPedido(
    @Body() createPedidoDto: CreatePedidoDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const venta = await this.ventasService.createPedido(
      createPedidoDto,
      request.user.id,
    );
    return this.withoutCosts(venta);
  }

  @Get(':id')
  @Roles('ADMINISTRADOR', 'VENDEDOR', 'CLIENTE')
  @ApiOperation({
    summary: 'Consultar una venta; los vendedores solo acceden a las propias',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Venta encontrada.' })
  @ApiResponse({ status: 404, description: 'Venta no encontrada.' })
  async findOne(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    const venta = await this.ventasService.findOne(
      Number(id),
      request.user.id,
      request.user.rol,
    );
    return this.forSalesRole(venta, request.user.rol);
  }

  @Patch(':id')
  @Roles('ADMINISTRADOR')
  @ApiOperation({ summary: 'Actualizar el estado de una venta (administrador)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Venta actualizada.' })
  @ApiResponse({ status: 403, description: 'Rol sin permisos.' })
  update(@Param('id') id: string, @Body() updateVentaDto: UpdateVentaDto) {
    return this.ventasService.update(Number(id), updateVentaDto);
  }

  @Patch(':id/estado')
  @Roles('ADMINISTRADOR', 'VENDEDOR')
  @ApiOperation({
    summary: 'Aprobar o rechazar un pedido pendiente',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Estado del pedido actualizado.' })
  @ApiResponse({
    status: 409,
    description: 'El pedido ya fue resuelto.',
  })
  updateEstado(
    @Param('id') id: string,
    @Body() updateVentaEstadoDto: UpdateVentaEstadoDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.ventasService
      .updateEstado(Number(id), updateVentaEstadoDto)
      .then((venta) => this.forSalesRole(venta, request.user.rol));
  }

  @Delete(':id')
  @Roles('ADMINISTRADOR')
  @ApiOperation({ summary: 'Eliminar una venta (administrador)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Venta eliminada.' })
  @ApiResponse({ status: 403, description: 'Rol sin permisos.' })
  remove(@Param('id') id: string) {
    return this.ventasService.remove(Number(id));
  }

  private forSalesRole(venta: Venta, rol: Usuario['rol']) {
    return rol === 'ADMINISTRADOR' ? venta : this.withoutCosts(venta);
  }

  private withoutCosts(venta: Venta): Omit<Venta, 'detalles'> & {
    detalles: Array<
      Omit<DetalleVenta, 'costoUnitario' | 'producto'> & {
        producto: Omit<Producto, 'precioCompra'>;
      }
    >;
  } {
    const { detalles, ...sale } = venta;
    return {
      ...sale,
      detalles: detalles.map(
        ({ costoUnitario, producto, ...detalle }) => {
          void costoUnitario;
          const { precioCompra, ...publicProduct } = producto;
          void precioCompra;
          return { ...detalle, producto: publicProduct };
        },
      ),
    };
  }
}
