import { Test, TestingModule } from '@nestjs/testing';
import { ProductosService } from './productos.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Producto } from './entities/producto.entity';
import { Categoria } from '../categorias/entities/categoria.entity';
import { Marca } from '../marcas/entities/marca.entity';
import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { DetalleVenta } from '../detalle_ventas/entities/detalle_venta.entity';
import { DetalleCompra } from '../compras/entities/detalle-compra.entity';
import { CreateProductoDto } from './dto/create-producto.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

describe('ProductosService', () => {
  let service: ProductosService;
  const productosRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  };
  const categoriasRepository = { findOneBy: jest.fn() };
  const marcasRepository = { findOneBy: jest.fn() };
  const detalleVentasRepository = { findOneBy: jest.fn() };
  const detalleComprasRepository = { findOneBy: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductosService,
        { provide: getRepositoryToken(Producto), useValue: productosRepository },
        { provide: getRepositoryToken(Categoria), useValue: categoriasRepository },
        { provide: getRepositoryToken(Marca), useValue: marcasRepository },
        { provide: getRepositoryToken(DetalleVenta), useValue: detalleVentasRepository },
        { provide: getRepositoryToken(DetalleCompra), useValue: detalleComprasRepository },
      ],
    }).compile();

    service = module.get<ProductosService>(ProductosService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('filters products by category and brand and loads both relations', async () => {
    productosRepository.find.mockResolvedValue([]);

    await service.findAll('2', '4');

    expect(productosRepository.find).toHaveBeenCalledWith({
      where: { categoriaId: 2, marcaId: 4 },
      relations: { categoria: true, marca: true },
      order: { nombre: 'ASC' },
    });
  });

  it('rejects malformed catalog filter IDs', async () => {
    await expect(service.findAll('0')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(productosRepository.find).not.toHaveBeenCalled();
  });

  it('rejects negative price and stock values in the create DTO', async () => {
    const dto = plainToInstance(CreateProductoDto, {
      codigo: 'FIG-001',
      nombre: 'Figura',
      precioCompra: 1,
      precioVenta: -1,
      stock: -1,
      categoriaId: 1,
    });

    const errors = await validate(dto);

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['precioVenta', 'stock']),
    );
  });

  it('rejects null stock instead of persisting an invalid database value', async () => {
    const dto = plainToInstance(CreateProductoDto, {
      codigo: 'FIG-001',
      nombre: 'Figura',
      precioCompra: 1,
      precioVenta: 1,
      stock: null,
      categoriaId: 1,
    });

    const errors = await validate(dto);

    expect(errors.map((error) => error.property)).toContain('stock');
  });

  it('rejects duplicate product codes when creating', async () => {
    productosRepository.findOneBy.mockResolvedValue({
      id: 2,
      codigo: 'FIG-001',
    });

    await expect(
      service.create({
        codigo: ' FIG-001 ',
        nombre: 'Figura',
        precioCompra: 1,
        precioVenta: 1,
        categoriaId: 1,
      } as CreateProductoDto),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('returns a clear conflict when updating to another product code', async () => {
    productosRepository.findOne.mockResolvedValue({ id: 1, codigo: 'OLD' });
    productosRepository.findOneBy.mockResolvedValue({ id: 2, codigo: 'TAKEN' });

    await expect(
      service.update(1, { codigo: 'TAKEN' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(productosRepository.save).not.toHaveBeenCalled();
  });

  it('preserves products referenced by sales or purchases', async () => {
    productosRepository.findOne.mockResolvedValue({ id: 5, codigo: 'USED' });
    detalleVentasRepository.findOneBy.mockResolvedValue({
      productoId: 5,
      ventaId: 10,
    });
    detalleComprasRepository.findOneBy.mockResolvedValue(null);

    await expect(service.remove(5)).rejects.toBeInstanceOf(ConflictException);
    expect(productosRepository.remove).not.toHaveBeenCalled();
  });
});
