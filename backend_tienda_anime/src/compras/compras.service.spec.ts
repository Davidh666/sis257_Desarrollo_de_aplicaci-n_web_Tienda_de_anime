import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Compra } from './entities/compra.entity';
import { ComprasService } from './compras.service';
import { DetalleCompra } from './entities/detalle-compra.entity';
import { Producto } from '../productos/entities/producto.entity';
import { Proveedor } from '../proveedores/entities/proveedor.entity';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

describe('ComprasService', () => {
  let service: ComprasService;
  const dataSource = { transaction: jest.fn() };
  const comprasRepository = {};

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ComprasService,
        { provide: getRepositoryToken(Compra), useValue: comprasRepository },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();
    service = module.get(ComprasService);
  });

  it('calculates purchase totals on the server and increments stock transactionally', async () => {
    const product = { id: 3, nombre: 'Manga', stock: 5, estado: true };
    const proveedorRepository = {
      findOneBy: jest.fn().mockResolvedValue({ id: 2, estado: true }),
    };
    const productoRepository = {
      findOne: jest.fn().mockResolvedValue(product),
      save: jest.fn().mockImplementation((value) => value),
    };
    const compraRepository = {
      create: jest.fn((value) => value),
      save: jest.fn().mockImplementation(async (value) => ({ ...value, id: 9 })),
      findOneOrFail: jest.fn().mockResolvedValue({ id: 9, total: 25 }),
    };
    const detalleRepository = {
      create: jest.fn((value) => value),
      save: jest.fn().mockResolvedValue([]),
    };
    const repositories = new Map<Function, object>([
      [Proveedor, proveedorRepository],
      [Producto, productoRepository],
      [Compra, compraRepository],
      [DetalleCompra, detalleRepository],
    ]);
    const manager = {
      getRepository: jest.fn((entity: Function) => {
        const repository = repositories.get(entity);
        if (!repository) throw new Error('Unexpected repository');
        return repository;
      }),
    };
    dataSource.transaction.mockImplementation((callback) => callback(manager));

    await service.create(
      {
        proveedorId: 2,
        items: [{ productoId: 3, cantidad: 2, costoUnitario: 12.5 }],
      },
      7,
    );

    expect(product.stock).toBe(7);
    expect(compraRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        proveedorId: 2,
        usuarioId: 7,
        total: 25,
        estado: 'COMPLETADA',
      }),
    );
    expect(detalleRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        productoId: 3,
        cantidad: 2,
        costoUnitario: 12.5,
        subtotal: 25,
        compraId: 9,
      }),
    );
  });

  it('removes purchased stock only when a completed purchase is annulled', async () => {
    const product = { id: 3, nombre: 'Manga', stock: 9 };
    const compra = { id: 9, estado: 'COMPLETADA' };
    const productoRepository = {
      findOne: jest.fn().mockResolvedValue(product),
      save: jest.fn().mockImplementation((value) => value),
    };
    const compraRepository = {
      findOne: jest.fn().mockResolvedValue(compra),
      save: jest.fn().mockImplementation((value) => value),
      findOneOrFail: jest.fn().mockResolvedValue({ id: 9, estado: 'ANULADA' }),
    };
    const detalleRepository = {
      findBy: jest.fn().mockResolvedValue([
        { compraId: 9, productoId: 3, cantidad: 4 },
      ]),
    };
    const repositories = new Map<Function, object>([
      [Compra, compraRepository],
      [DetalleCompra, detalleRepository],
      [Producto, productoRepository],
    ]);
    const manager = {
      getRepository: jest.fn((entity: Function) => {
        const repository = repositories.get(entity);
        if (!repository) throw new Error('Unexpected repository');
        return repository;
      }),
    };
    dataSource.transaction.mockImplementation((callback) => callback(manager));

    await service.cancel(9);

    expect(product.stock).toBe(5);
    expect(compra.estado).toBe('ANULADA');
    expect(compraRepository.save).toHaveBeenCalledWith(compra);
  });

  it('rejects purchases for missing or inactive suppliers', async () => {
    const proveedorRepository = {
      findOneBy: jest.fn().mockResolvedValue(null),
    };
    const manager = {
      getRepository: jest.fn().mockReturnValue(proveedorRepository),
    };
    dataSource.transaction.mockImplementation((callback) => callback(manager));

    await expect(
      service.create(
        {
          proveedorId: 99,
          items: [{ productoId: 3, cantidad: 1, costoUnitario: 5 }],
        },
        7,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects purchase totals above the supported limit', async () => {
    const proveedorRepository = {
      findOneBy: jest.fn().mockResolvedValue({ id: 2, estado: true }),
    };
    const producto = { id: 3, stock: 0, estado: true };
    const productoRepository = {
      findOne: jest.fn().mockResolvedValue(producto),
      save: jest.fn().mockResolvedValue(producto),
    };
    const manager = {
      getRepository: jest.fn((entity: Function) =>
        entity === Proveedor ? proveedorRepository : productoRepository,
      ),
    };
    dataSource.transaction.mockImplementation((callback) => callback(manager));

    await expect(
      service.create(
        {
          proveedorId: 2,
          items: [
            { productoId: 3, cantidad: 1, costoUnitario: 100000000 },
          ],
        },
        7,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects cancelling missing or already-cancelled purchases', async () => {
    const compraRepository = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 9, estado: 'ANULADA' }),
    };
    const manager = {
      getRepository: jest.fn().mockReturnValue(compraRepository),
    };
    dataSource.transaction.mockImplementation((callback) => callback(manager));

    await expect(service.cancel(9)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.cancel(9)).rejects.toBeInstanceOf(ConflictException);
  });
});
