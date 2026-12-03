import { Test, TestingModule } from '@nestjs/testing';
import { VentasService } from './ventas.service';
import { DataSource } from 'typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';
import { MetodoPago, Venta } from './entities/venta.entity';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Producto } from '../productos/entities/producto.entity';
import { DetalleVenta } from '../detalle_ventas/entities/detalle_venta.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';

describe('VentasService', () => {
  let service: VentasService;
  const dataSource = {
    transaction: jest.fn(),
  };
  const ventasRepository = {
    createQueryBuilder: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VentasService,
        { provide: getRepositoryToken(Venta), useValue: ventasRepository },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = module.get<VentasService>(VentasService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('limits a vendor sales query to the authenticated user', async () => {
    ventasRepository.find.mockResolvedValue([]);

    await service.findAll(42, 'VENDEDOR');

    expect(ventasRepository.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { usuarioId: 42 } }),
    );
  });

  it('does not return another vendor sale by id', async () => {
    ventasRepository.findOne.mockResolvedValue(null);

    await expect(service.findOne(12, 42, 'VENDEDOR')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(ventasRepository.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 12, usuarioId: 42 } }),
    );
  });

  it('allows administrators to query sales without an owner filter', async () => {
    ventasRepository.find.mockResolvedValue([]);

    await service.findAll(42, 'ADMINISTRADOR');

    expect(ventasRepository.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: {} }),
    );
  });

  it('limits customer history to sales linked to the authenticated customer', async () => {
    ventasRepository.find.mockResolvedValue([]);

    await service.findAll(19, 'CLIENTE');

    expect(ventasRepository.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { clienteId: 19 } }),
    );
  });

  it('returns daily totals and confirmed sales for the selected date range', async () => {
    const sale = {
      id: 8,
      correlativo: 'AK-000008',
      fecha: new Date('2026-12-01T10:00:00'),
      total: '25.00',
      estado: 'COMPLETADA',
      metodoPago: MetodoPago.EFECTIVO,
      detalles: [
        {
          cantidad: 2,
          precioUnitario: '12.50',
          costoUnitario: '7.50',
          subtotal: '25.00',
        },
      ],
    };
    const saleWithUnknownCost = {
      id: 9,
      correlativo: 'AK-000009',
      fecha: new Date('2026-12-01T11:00:00'),
      total: '20.00',
      estado: 'APROBADO',
      metodoPago: 'QR',
      detalles: [
        {
          cantidad: 1,
          precioUnitario: '20.00',
          costoUnitario: null,
          subtotal: '20.00',
        },
      ],
    };
    const queryBuilder = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([
        {
          fecha: '2026-12-01',
          cantidadVentas: '2',
          totalVendido: '50.00',
          totalEfectivo: '30.00',
          totalQr: '20.00',
          ventasSinMetodo: '0',
          totalSinMetodo: '0.00',
        },
      ]),
      getMany: jest.fn().mockResolvedValue([sale, saleWithUnknownCost]),
    };
    ventasRepository.createQueryBuilder.mockReturnValue(queryBuilder);

    const report = await service.reporteDiario({
      fechaInicio: '2026-12-01',
      fechaFin: '2026-12-01',
    });

    expect(report).toEqual({
      fechaInicio: '2026-12-01',
      fechaFin: '2026-12-01',
      resumenDiario: [
        {
          fecha: '2026-12-01',
          cantidadVentas: 2,
          totalVendido: 50,
          totalEfectivo: 30,
          totalQr: 20,
          ventasSinMetodo: 0,
          totalSinMetodo: 0,
          gananciaTotal: 10,
          gananciaEfectivo: 10,
          gananciaQr: 0,
          gananciaSinMetodo: 0,
          ventasSinCosto: 1,
        },
      ],
      ventas: [
        {
          ...sale,
          ganancia: 10,
          detalles: [{ ...sale.detalles[0], ganancia: 10 }],
        },
        {
          ...saleWithUnknownCost,
          ganancia: null,
          detalles: [{ ...saleWithUnknownCost.detalles[0], ganancia: null }],
        },
      ],
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'venta.estado IN (:...estadosConfirmados)',
      { estadosConfirmados: ['COMPLETADA', 'APROBADO'] },
    );
    expect(queryBuilder.getMany).toHaveBeenCalledTimes(1);
  });

  it('rejects a daily report when the start date is after the end date', async () => {
    await expect(
      service.reporteDiario({
        fechaInicio: '2026-12-05',
        fechaFin: '2026-12-01',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(ventasRepository.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('records a sale transactionally with server prices and authenticated seller', async () => {
    const producto = {
      id: 5,
      nombre: 'Figura',
      precioVenta: '12.50',
      precioCompra: '7.50',
      stock: 4,
      estado: true,
    };
    const usuarioRepository = {
      findOneBy: jest.fn().mockResolvedValue({ id: 19, rol: 'CLIENTE' }),
    };
    const productoRepository = {
      findOne: jest.fn().mockResolvedValue(producto),
      save: jest.fn().mockImplementation((value) => value),
    };
    const ventaRepository = {
      create: jest.fn((value) => value),
      save: jest.fn().mockImplementation(async (value) => ({ ...value, id: 8 })),
      findOneOrFail: jest.fn().mockResolvedValue({ id: 8, total: 25 }),
    };
    const detalleRepository = {
      create: jest.fn((value) => value),
      save: jest.fn().mockResolvedValue([]),
    };
    const repositories = new Map<Function, object>([
      [Usuario, usuarioRepository],
      [Producto, productoRepository],
      [Venta, ventaRepository],
      [DetalleVenta, detalleRepository],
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
        clienteId: 19,
        metodoPago: MetodoPago.EFECTIVO,
        montoRecibido: 30,
        cambio: 5,
        items: [{ productoId: 5, cantidad: 2 }],
      },
      42,
    );

    expect(producto.stock).toBe(2);
    expect(ventaRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        clienteId: 19,
        usuarioId: 42,
        total: 25,
        estado: 'COMPLETADA',
        metodoPago: MetodoPago.EFECTIVO,
      }),
    );
    expect(ventaRepository.save).toHaveBeenCalled();
    expect(detalleRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        productoId: 5,
        cantidad: 2,
        precioUnitario: 12.5,
        costoUnitario: 7.5,
        subtotal: 25,
        ventaId: 8,
      }),
    );
    expect(detalleRepository.save).toHaveBeenCalled();
  });

  it('rejects insufficient stock before creating sale details', async () => {
    const producto = {
      id: 5,
      nombre: 'Figura',
      precioVenta: '12.50',
      precioCompra: '7.50',
      stock: 1,
      estado: true,
    };
    const usuarioRepository = {
      findOneBy: jest.fn().mockResolvedValue({ id: 19, rol: 'CLIENTE' }),
    };
    const productoRepository = {
      findOne: jest.fn().mockResolvedValue(producto),
      save: jest.fn(),
    };
    const ventaRepository = {
      create: jest.fn(),
      save: jest.fn(),
    };
    const detalleRepository = {
      create: jest.fn(),
      save: jest.fn(),
    };
    const repositories = new Map<Function, object>([
      [Usuario, usuarioRepository],
      [Producto, productoRepository],
      [Venta, ventaRepository],
      [DetalleVenta, detalleRepository],
    ]);
    const manager = {
      getRepository: jest.fn((entity: Function) => {
        const repository = repositories.get(entity);
        if (!repository) throw new Error('Unexpected repository');
        return repository;
      }),
    };
    dataSource.transaction.mockImplementation((callback) => callback(manager));

    await expect(
      service.create(
        {
          clienteId: 19,
          metodoPago: MetodoPago.EFECTIVO,
          montoRecibido: 25,
          cambio: 0,
          items: [{ productoId: 5, cantidad: 2 }],
        },
        42,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(producto.stock).toBe(1);
    expect(ventaRepository.save).not.toHaveBeenCalled();
    expect(detalleRepository.save).not.toHaveBeenCalled();
  });

  it('rejects sales when the product has no known purchase cost', async () => {
    const producto = {
      id: 5,
      nombre: 'Figura',
      precioVenta: '12.50',
      precioCompra: null,
      stock: 4,
      estado: true,
    };
    const usuarioRepository = {
      findOneBy: jest.fn().mockResolvedValue({ id: 19, rol: 'CLIENTE' }),
    };
    const productoRepository = {
      findOne: jest.fn().mockResolvedValue(producto),
      save: jest.fn(),
    };
    const ventaRepository = {
      create: jest.fn(),
      save: jest.fn(),
    };
    const detalleRepository = {
      create: jest.fn(),
      save: jest.fn(),
    };
    const repositories = new Map<Function, object>([
      [Usuario, usuarioRepository],
      [Producto, productoRepository],
      [Venta, ventaRepository],
      [DetalleVenta, detalleRepository],
    ]);
    const manager = {
      getRepository: jest.fn((entity: Function) => {
        const repository = repositories.get(entity);
        if (!repository) throw new Error('Unexpected repository');
        return repository;
      }),
    };
    dataSource.transaction.mockImplementation((callback) => callback(manager));

    await expect(
      service.create(
        {
          clienteId: 19,
          metodoPago: MetodoPago.EFECTIVO,
          montoRecibido: 25,
          cambio: 0,
          items: [{ productoId: 5, cantidad: 2 }],
        },
        42,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(productoRepository.save).not.toHaveBeenCalled();
    expect(ventaRepository.save).not.toHaveBeenCalled();
    expect(detalleRepository.save).not.toHaveBeenCalled();
  });

  it('reserves stock when creating a customer order and stores it as pending', async () => {
    const producto = {
      id: 5,
      nombre: 'Figura',
      precioVenta: '12.50',
      precioCompra: null,
      stock: 4,
      estado: true,
    };
    const productoRepository = {
      findOne: jest.fn().mockResolvedValue(producto),
      save: jest.fn().mockImplementation((value) => value),
    };
    const ventaRepository = {
      create: jest.fn((value) => value),
      save: jest.fn().mockImplementation(async (value) => ({ ...value, id: 8 })),
      findOneOrFail: jest.fn().mockResolvedValue({ id: 8, estado: 'PENDIENTE' }),
    };
    const detalleRepository = {
      create: jest.fn((value) => value),
      save: jest.fn().mockResolvedValue([]),
    };
    const repositories = new Map<Function, object>([
      [Producto, productoRepository],
      [Venta, ventaRepository],
      [DetalleVenta, detalleRepository],
    ]);
    const manager = {
      getRepository: jest.fn((entity: Function) => {
        const repository = repositories.get(entity);
        if (!repository) throw new Error('Unexpected repository');
        return repository;
      }),
    };
    dataSource.transaction.mockImplementation((callback) => callback(manager));

    await service.createPedido(
      {
        metodoPago: MetodoPago.EFECTIVO,
        montoRecibido: 30,
        cambio: 5,
        items: [{ productoId: 5, cantidad: 2 }],
      },
      19,
    );

    expect(producto.stock).toBe(2);
    expect(productoRepository.save).toHaveBeenCalledWith(producto);
    expect(ventaRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        clienteId: 19,
        usuarioId: null,
        estado: 'PENDIENTE',
        total: 25,
        metodoPago: 'EFECTIVO',
      }),
    );
    expect(detalleRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        productoId: 5,
        cantidad: 2,
        precioUnitario: 12.5,
        costoUnitario: null,
        subtotal: 25,
        ventaId: 8,
      }),
    );
  });

  it('restores reserved stock when a pending customer order is rejected', async () => {
    const producto = { id: 5, stock: 2 };
    const pedido = {
      id: 8,
      estado: 'PENDIENTE',
      clienteId: 19,
      usuarioId: null,
      detalles: [{ productoId: 5, cantidad: 3 }],
    };
    const productoRepository = {
      findOne: jest.fn().mockResolvedValue(producto),
      save: jest.fn().mockImplementation((value) => value),
    };
    const detalleRepository = {
      findBy: jest.fn().mockResolvedValue(pedido.detalles),
    };
    const ventaRepository = {
      findOne: jest.fn().mockResolvedValue(pedido),
      save: jest.fn().mockImplementation((value) => value),
      findOneOrFail: jest
        .fn()
        .mockResolvedValue({ ...pedido, estado: 'RECHAZADO' }),
    };
    const repositories = new Map<Function, object>([
      [Venta, ventaRepository],
      [Producto, productoRepository],
      [DetalleVenta, detalleRepository],
    ]);
    const manager = {
      getRepository: jest.fn((entity: Function) => {
        const repository = repositories.get(entity);
        if (!repository) throw new Error('Unexpected repository');
        return repository;
      }),
    };
    dataSource.transaction.mockImplementation((callback) => callback(manager));

    await service.updateEstado(8, { estado: 'RECHAZADO' });

    expect(producto.stock).toBe(5);
    expect(productoRepository.save).toHaveBeenCalledWith(producto);
    expect(ventaRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ estado: 'RECHAZADO' }),
    );
  });

  it('rejects a sale when its customer is unavailable', async () => {
    const usuarioRepository = { findOneBy: jest.fn().mockResolvedValue(null) };
    const manager = {
      getRepository: jest.fn().mockReturnValue(usuarioRepository),
    };
    dataSource.transaction.mockImplementation((callback) => callback(manager));

    await expect(
      service.create(
        {
          clienteId: 99,
          metodoPago: MetodoPago.EFECTIVO,
          montoRecibido: 12.5,
          cambio: 0,
          items: [{ productoId: 5, cantidad: 1 }],
        },
        42,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('prevents editing or deleting a pending customer order', async () => {
    const pendingOrder = {
      id: 8,
      usuarioId: null,
      clienteId: 19,
      estado: 'PENDIENTE',
    };
    ventasRepository.findOneBy.mockResolvedValue(pendingOrder);

    await expect(
      service.update(8, { estado: 'ANULADA' }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(service.remove(8)).rejects.toBeInstanceOf(ConflictException);
    expect(ventasRepository.save).not.toHaveBeenCalled();
    expect(ventasRepository.remove).not.toHaveBeenCalled();
  });
});
