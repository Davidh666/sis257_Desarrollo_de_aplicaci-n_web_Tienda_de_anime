import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { CreateVentaDto } from './dto/create-venta.dto';
import { CreatePedidoDto } from './dto/create-pedido.dto';
import { GetReporteDiarioDto } from './dto/get-reporte-diario.dto';
import { UpdateVentaDto } from './dto/update-venta.dto';
import { UpdateVentaEstadoDto } from './dto/update-venta-estado.dto';
import { MetodoPago, Venta } from './entities/venta.entity';
import { DataSource, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { Producto } from '../productos/entities/producto.entity';
import { DetalleVenta } from '../detalle_ventas/entities/detalle_venta.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import type { UserRole } from '../auth/interfaces/user-role.interface';

interface ReporteDiarioRaw {
  fecha: string | Date;
  cantidadVentas: string | number;
  totalVendido: string | number;
  totalEfectivo: string | number;
  totalQr: string | number;
  ventasSinMetodo: string | number;
  totalSinMetodo: string | number;
}

type DetalleVentaConGanancia = DetalleVenta & { ganancia: number | null };
type VentaConGanancia = Omit<Venta, 'detalles'> & {
  ganancia: number | null;
  detalles: DetalleVentaConGanancia[];
};

export interface ReporteDiario {
  fechaInicio: string;
  fechaFin: string;
  resumenDiario: Array<{
    fecha: string;
    cantidadVentas: number;
    totalVendido: number;
    totalEfectivo: number;
    totalQr: number;
    ventasSinMetodo: number;
    totalSinMetodo: number;
    gananciaTotal: number;
    gananciaEfectivo: number;
    gananciaQr: number;
    gananciaSinMetodo: number;
    ventasSinCosto: number;
  }>;
  ventas: VentaConGanancia[];
}

@Injectable()
export class VentasService {
  constructor(
    @InjectRepository(Venta)
    private ventasRepository: Repository<Venta>,
    private dataSource: DataSource,
  ) {}

  async create(
    createVentaDto: CreateVentaDto,
    usuarioId: number,
  ): Promise<Venta> {
    return this.dataSource.transaction(async (manager) => {
      const cliente = await manager.getRepository(Usuario).findOneBy({
        id: createVentaDto.clienteId,
        estado: true,
        rol: 'CLIENTE',
      });
      if (!cliente) {
        throw new NotFoundException('El cliente no existe o está inactivo');
      }

      const detalleData: Array<{
        productoId: number;
        cantidad: number;
        precioUnitario: number;
        costoUnitario: number;
        subtotal: number;
      }> = [];

      for (const item of createVentaDto.items) {
        const producto = await manager.getRepository(Producto).findOne({
          where: { id: item.productoId, estado: true },
          lock: { mode: 'pessimistic_write' },
        });
        if (!producto) {
          throw new NotFoundException(
            `El producto ${item.productoId} no existe o está inactivo`,
          );
        }
        if (producto.stock < item.cantidad) {
          throw new BadRequestException(
            `Stock insuficiente para el producto ${producto.nombre}`,
          );
        }
        if (producto.precioCompra === null || producto.precioCompra === undefined) {
          throw new BadRequestException(
            `Registra el precio de compra de ${producto.nombre} antes de venderlo`,
          );
        }

        const precioUnitario = Number(producto.precioVenta);
        const costoUnitario = Number(producto.precioCompra);
        const subtotal = Number((precioUnitario * item.cantidad).toFixed(2));
        detalleData.push({
          productoId: producto.id,
          cantidad: item.cantidad,
          precioUnitario,
          costoUnitario,
          subtotal,
        });
        producto.stock -= item.cantidad;
        await manager.getRepository(Producto).save(producto);
      }

      const total = Number(
        detalleData.reduce((sum, item) => sum + item.subtotal, 0).toFixed(2),
      );
      this.validatePayment(
        createVentaDto.metodoPago,
        createVentaDto.montoRecibido,
        createVentaDto.cambio,
        total,
      );

      const ventaRepository = manager.getRepository(Venta);
      const venta = await ventaRepository.save(
        ventaRepository.create({
          correlativo: `AK-${randomBytes(8).toString('hex').toUpperCase()}`,
          clienteId: cliente.id,
          usuarioId,
          total,
          estado: 'COMPLETADA',
          metodoPago: createVentaDto.metodoPago,
        }),
      );

      const detalleRepository = manager.getRepository(DetalleVenta);
      await detalleRepository.save(
        detalleData.map((item) =>
          detalleRepository.create({ ...item, ventaId: venta.id }),
        ),
      );

      return ventaRepository.findOneOrFail({
        where: { id: venta.id },
        relations: {
          cliente: true,
          usuario: true,
          detalles: { producto: true },
        },
      });
    });
  }

  async createPedido(
    createPedidoDto: CreatePedidoDto,
    clienteId: number,
  ): Promise<Venta> {
    return this.dataSource.transaction(async (manager) => {
      const detalleData: Array<{
        productoId: number;
        cantidad: number;
        precioUnitario: number;
        costoUnitario: number | null;
        subtotal: number;
      }> = [];
      const productoRepository = manager.getRepository(Producto);

      for (const item of createPedidoDto.items) {
        const producto = await productoRepository.findOne({
          where: { id: item.productoId, estado: true },
          lock: { mode: 'pessimistic_write' },
        });
        if (!producto) {
          throw new NotFoundException(
            `El producto ${item.productoId} no existe o está inactivo`,
          );
        }
        if (producto.stock < item.cantidad) {
          throw new BadRequestException(
            `Stock insuficiente para el producto ${producto.nombre}`,
          );
        }
        const precioUnitario = Number(producto.precioVenta);
        const costoUnitario =
          producto.precioCompra === null || producto.precioCompra === undefined
            ? null
            : Number(producto.precioCompra);
        const subtotal = Number((precioUnitario * item.cantidad).toFixed(2));
        detalleData.push({
          productoId: producto.id,
          cantidad: item.cantidad,
          precioUnitario,
          costoUnitario,
          subtotal,
        });
        producto.stock -= item.cantidad;
        await productoRepository.save(producto);
      }

      const total = Number(
        detalleData.reduce((sum, item) => sum + item.subtotal, 0).toFixed(2),
      );
      this.validatePayment(
        createPedidoDto.metodoPago,
        createPedidoDto.montoRecibido,
        createPedidoDto.cambio,
        total,
      );
      const ventaRepository = manager.getRepository(Venta);
      const pedido = await ventaRepository.save(
        ventaRepository.create({
          correlativo: `AK-${randomBytes(8).toString('hex').toUpperCase()}`,
          clienteId,
          usuarioId: null,
          total,
          estado: 'PENDIENTE',
          metodoPago: createPedidoDto.metodoPago,
        }),
      );
      const detalleRepository = manager.getRepository(DetalleVenta);
      await detalleRepository.save(
        detalleData.map((item) =>
          detalleRepository.create({ ...item, ventaId: pedido.id }),
        ),
      );

      return ventaRepository.findOneOrFail({
        where: { id: pedido.id },
        relations: {
          cliente: true,
          usuario: true,
          detalles: { producto: true },
        },
      });
    });
  }

  async findAll(usuarioId: number, rol: UserRole): Promise<Venta[]> {
    return this.ventasRepository.find({
      where:
        rol === 'ADMINISTRADOR'
          ? {}
          : rol === 'VENDEDOR'
            ? { usuarioId }
            : { clienteId: usuarioId },
      relations: {
        cliente: true,
        usuario: true,
        detalles: { producto: true },
      },
      order: { fecha: 'DESC' },
    });
  }

  async reporteDiario(
    query: GetReporteDiarioDto,
  ): Promise<ReporteDiario> {
    const fechaActual = this.formatDateOnly(new Date());
    const fechaInicio = query.fechaInicio ?? query.fechaFin ?? fechaActual;
    const fechaFin = query.fechaFin ?? query.fechaInicio ?? fechaActual;
    if (fechaInicio > fechaFin) {
      throw new BadRequestException(
        'La fecha inicial no puede ser posterior a la fecha final',
      );
    }

    const fechaFinExclusiva = this.addOneDay(fechaFin);
    const estadosConfirmados = ['COMPLETADA', 'APROBADO'];
    const summaryQuery = this.ventasRepository
      .createQueryBuilder('venta')
      .select('DATE(venta.fecha)', 'fecha')
      .addSelect('COUNT(venta.id)', 'cantidadVentas')
      .addSelect('COALESCE(SUM(venta.total), 0)', 'totalVendido')
      .addSelect(
        "COALESCE(SUM(CASE WHEN venta.metodoPago = 'EFECTIVO' THEN venta.total ELSE 0 END), 0)",
        'totalEfectivo',
      )
      .addSelect(
        "COALESCE(SUM(CASE WHEN venta.metodoPago = 'QR' THEN venta.total ELSE 0 END), 0)",
        'totalQr',
      )
      .addSelect(
        'COUNT(CASE WHEN venta.metodoPago IS NULL THEN 1 END)',
        'ventasSinMetodo',
      )
      .addSelect(
        'COALESCE(SUM(CASE WHEN venta.metodoPago IS NULL THEN venta.total ELSE 0 END), 0)',
        'totalSinMetodo',
      )
      .where('venta.fecha >= CAST(:fechaInicio AS date)', { fechaInicio })
      .andWhere('venta.fecha < CAST(:fechaFin AS date)', {
        fechaFin: fechaFinExclusiva,
      })
      .andWhere('venta.estado IN (:...estadosConfirmados)', {
        estadosConfirmados,
      })
      .groupBy('DATE(venta.fecha)')
      .orderBy('DATE(venta.fecha)', 'DESC');

    const salesQuery = this.ventasRepository
      .createQueryBuilder('venta')
      .leftJoinAndSelect('venta.cliente', 'cliente')
      .leftJoinAndSelect('venta.detalles', 'detalle')
      .leftJoinAndSelect('detalle.producto', 'producto')
      .where('venta.fecha >= CAST(:fechaInicio AS date)', { fechaInicio })
      .andWhere('venta.fecha < CAST(:fechaFin AS date)', {
        fechaFin: fechaFinExclusiva,
      })
      .andWhere('venta.estado IN (:...estadosConfirmados)', {
        estadosConfirmados,
      })
      .orderBy('venta.fecha', 'DESC');

    const [summaryRows, sales] = await Promise.all([
      summaryQuery.getRawMany<ReporteDiarioRaw>(),
      salesQuery.getMany(),
    ]);
    const gananciasPorDia = new Map<
      string,
      {
        gananciaTotal: number;
        gananciaEfectivo: number;
        gananciaQr: number;
        gananciaSinMetodo: number;
        ventasSinCosto: number;
      }
    >();
    const ventasConGanancia: VentaConGanancia[] = sales.map((venta) => {
      const detalles = venta.detalles.map((detalle) => {
        const ganancia =
          detalle.costoUnitario === null ||
          detalle.costoUnitario === undefined
            ? null
            : this.toMoney(
                (this.toCents(Number(detalle.precioUnitario)) -
                  this.toCents(Number(detalle.costoUnitario))) *
                  detalle.cantidad,
              );
        return Object.assign({}, detalle, { ganancia });
      });
      const tieneCostoDesconocido =
        detalles.length === 0 || detalles.some((detalle) => detalle.ganancia === null);
      const ganancia =
        tieneCostoDesconocido
          ? null
          : this.toMoney(
              detalles.reduce(
                (sum, detalle) => sum + this.toCents(Number(detalle.ganancia)),
                0,
              ),
            );
      const fecha = this.formatDateOnly(venta.fecha);
      const ganancias = gananciasPorDia.get(fecha) ?? {
        gananciaTotal: 0,
        gananciaEfectivo: 0,
        gananciaQr: 0,
        gananciaSinMetodo: 0,
        ventasSinCosto: 0,
      };

      if (ganancia === null) {
        ganancias.ventasSinCosto += 1;
      } else {
        ganancias.gananciaTotal = this.toMoney(
          this.toCents(ganancias.gananciaTotal) + this.toCents(ganancia),
        );
        if (venta.metodoPago === MetodoPago.EFECTIVO) {
          ganancias.gananciaEfectivo = this.toMoney(
            this.toCents(ganancias.gananciaEfectivo) + this.toCents(ganancia),
          );
        } else if (venta.metodoPago === MetodoPago.QR) {
          ganancias.gananciaQr = this.toMoney(
            this.toCents(ganancias.gananciaQr) + this.toCents(ganancia),
          );
        } else {
          ganancias.gananciaSinMetodo = this.toMoney(
            this.toCents(ganancias.gananciaSinMetodo) + this.toCents(ganancia),
          );
        }
      }
      gananciasPorDia.set(fecha, ganancias);
      return Object.assign({}, venta, { detalles, ganancia });
    });

    return {
      fechaInicio,
      fechaFin,
      resumenDiario: summaryRows.map((row) => ({
        fecha:
          row.fecha instanceof Date
            ? this.formatDateOnly(row.fecha)
            : row.fecha.slice(0, 10),
        cantidadVentas: Number(row.cantidadVentas),
        totalVendido: Number(row.totalVendido),
        totalEfectivo: Number(row.totalEfectivo),
        totalQr: Number(row.totalQr),
        ventasSinMetodo: Number(row.ventasSinMetodo),
        totalSinMetodo: Number(row.totalSinMetodo),
        ...(gananciasPorDia.get(
          row.fecha instanceof Date
            ? this.formatDateOnly(row.fecha)
            : row.fecha.slice(0, 10),
        ) ?? {
          gananciaTotal: 0,
          gananciaEfectivo: 0,
          gananciaQr: 0,
          gananciaSinMetodo: 0,
          ventasSinCosto: 0,
        }),
      })),
      ventas: ventasConGanancia,
    };
  }

  async findOne(
    id: number,
    usuarioId: number,
    rol: UserRole,
  ): Promise<Venta> {
    const venta = await this.ventasRepository.findOne({
      where: {
        id,
        ...(rol === 'VENDEDOR'
          ? { usuarioId }
          : rol === 'CLIENTE'
            ? { clienteId: usuarioId }
            : {}),
      },
      relations: {
        cliente: true,
        usuario: true,
        detalles: { producto: true },
      },
    });
    if (!venta) {
      throw new NotFoundException('La venta no existe');
    }

    return venta;
  }

  async updateEstado(
    id: number,
    updateVentaEstadoDto: UpdateVentaEstadoDto,
  ): Promise<Venta> {
    return this.dataSource.transaction(async (manager) => {
      const ventaRepository = manager.getRepository(Venta);
      const venta = await ventaRepository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!venta) {
        throw new NotFoundException('El pedido no existe');
      }
      if (venta.estado !== 'PENDIENTE') {
        throw new ConflictException('Solo se pueden resolver pedidos pendientes');
      }

      if (
        updateVentaEstadoDto.estado === 'RECHAZADO' &&
        venta.usuarioId === null &&
        venta.clienteId !== null
      ) {
        const productoRepository = manager.getRepository(Producto);
        const detalles = await manager
          .getRepository(DetalleVenta)
          .findBy({ ventaId: id });
        for (const detalle of detalles) {
          const producto = await productoRepository.findOne({
            where: { id: detalle.productoId },
            lock: { mode: 'pessimistic_write' },
          });
          if (!producto) {
            throw new NotFoundException(
              `No se puede liberar el stock del producto ${detalle.productoId}`,
            );
          }
          producto.stock += detalle.cantidad;
          await productoRepository.save(producto);
        }
      }

      venta.estado = updateVentaEstadoDto.estado;
      await ventaRepository.save(venta);
      return ventaRepository.findOneOrFail({
        where: { id },
        relations: {
          cliente: true,
          usuario: true,
          detalles: { producto: true },
        },
      });
    });
  }

  async update(id: number, updateVentaDto: UpdateVentaDto): Promise<Venta> {
    const venta = await this.ventasRepository.findOneBy({ id });
    if (!venta) throw new NotFoundException('La venta no existe');
    if (this.isCustomerOrder(venta)) {
      throw new ConflictException(
        'Los pedidos de clientes deben aprobarse o rechazarse por su endpoint de estado',
      );
    }
    Object.assign(venta, updateVentaDto);
    return this.ventasRepository.save(venta);
  }

  async remove(id: number): Promise<Venta> {
    const venta = await this.ventasRepository.findOneBy({ id });
    if (!venta) throw new NotFoundException('La venta no existe');
    if (this.isCustomerOrder(venta) && venta.estado === 'PENDIENTE') {
      throw new ConflictException(
        'Rechaza el pedido pendiente antes de eliminarlo para liberar el stock',
      );
    }
    return this.ventasRepository.remove(venta);
  }

  private isCustomerOrder(venta: Venta): boolean {
    return (
      venta.usuarioId === null &&
      venta.clienteId !== null &&
      ['PENDIENTE', 'APROBADO', 'RECHAZADO'].includes(venta.estado)
    );
  }

  private formatDateOnly(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private addOneDay(date: string): string {
    const [year, month, day] = date.split('-').map(Number);
    const nextDate = new Date(Date.UTC(year, month - 1, day + 1));
    return nextDate.toISOString().slice(0, 10);
  }

  private toCents(value: number): number {
    return Math.round(value * 100);
  }

  private toMoney(valueInCents: number): number {
    return Number((valueInCents / 100).toFixed(2));
  }

  private validatePayment(
    metodoPago: MetodoPago,
    montoRecibido: number,
    cambio: number,
    total: number,
  ): void {
    const totalEnCentavos = Math.round(total * 100);
    const montoRecibidoEnCentavos = Math.round(montoRecibido * 100);
    const cambioEnCentavos = Math.round(cambio * 100);
    const cambioEsperado = montoRecibidoEnCentavos - totalEnCentavos;

    if (cambioEsperado < 0 || cambioEnCentavos !== cambioEsperado) {
      throw new BadRequestException(
        'El monto recibido y el cambio no coinciden con el total de la venta',
      );
    }
    if (
      metodoPago === MetodoPago.QR &&
      (montoRecibidoEnCentavos !== totalEnCentavos || cambioEnCentavos !== 0)
    ) {
      throw new BadRequestException(
        'El pago QR debe corresponder al total exacto de la venta',
      );
    }
  }
}