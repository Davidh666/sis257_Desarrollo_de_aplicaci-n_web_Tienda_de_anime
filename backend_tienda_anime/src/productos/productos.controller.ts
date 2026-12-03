import { ClassSerializerInterceptor, Controller, Get, Post, Body, Patch, Param, Delete, UseInterceptors, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { ProductosService } from './productos.service';
import { CreateProductoDto } from './dto/create-producto.dto';
import { UpdateProductoDto } from './dto/update-producto.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import type { Usuario } from '../usuarios/entities/usuario.entity';
import { Producto } from './entities/producto.entity';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiQuery,
} from '@nestjs/swagger';

type AuthenticatedRequest = Request & { user: Usuario };

@ApiTags('Productos')
@ApiBearerAuth('access-token')
@Controller('productos')
@UseInterceptors(ClassSerializerInterceptor)
@Roles('ADMINISTRADOR', 'VENDEDOR', 'CLIENTE')
export class ProductosController {
  constructor(private readonly productosService: ProductosService) {}

  @Post()
  @Roles('ADMINISTRADOR')
  @ApiOperation({ summary: 'Crear un producto (solo administrador)' })
  @ApiResponse({ status: 201, description: 'Producto creado.' })
  @ApiResponse({ status: 403, description: 'Rol sin permisos.' })
  create(@Body() createProductoDto: CreateProductoDto) {
    return this.productosService.create(createProductoDto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar productos' })
  @ApiQuery({ name: 'categoriaId', required: false, type: Number })
  @ApiQuery({ name: 'marcaId', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Lista de productos.' })
  async findAll(
    @Req() request: AuthenticatedRequest,
    @Query('categoriaId') categoriaId?: string,
    @Query('marcaId') marcaId?: string,
  ) {
    const productos = await this.productosService.findAll(categoriaId, marcaId);
    return productos.map((producto) =>
      this.forCatalogRole(producto, request.user.rol),
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar un producto por ID' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Producto encontrado.' })
  @ApiResponse({ status: 404, description: 'Producto no encontrado.' })
  async findOne(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    const producto = await this.productosService.findOne(+id);
    return this.forCatalogRole(producto, request.user.rol);
  }

  @Patch(':id')
  @Roles('ADMINISTRADOR')
  @ApiOperation({ summary: 'Actualizar un producto (solo administrador)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Producto actualizado.' })
  @ApiResponse({ status: 403, description: 'Rol sin permisos.' })
  update(@Param('id') id: string, @Body() updateProductoDto: UpdateProductoDto) {
    return this.productosService.update(+id, updateProductoDto);
  }

  @Delete(':id')
  @Roles('ADMINISTRADOR')
  @ApiOperation({ summary: 'Eliminar un producto (solo administrador)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: 200, description: 'Producto eliminado.' })
  @ApiResponse({ status: 403, description: 'Rol sin permisos.' })
  remove(@Param('id') id: string) {
    return this.productosService.remove(+id);
  }

  private forCatalogRole(
    producto: Producto,
    rol: Usuario['rol'],
  ): Producto | Omit<Producto, 'precioCompra'> {
    if (rol === 'ADMINISTRADOR') return producto;

    const { precioCompra, ...publicProduct } = producto;
    void precioCompra;
    return publicProduct;
  }
}
