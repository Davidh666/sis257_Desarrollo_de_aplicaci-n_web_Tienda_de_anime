import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { Producto } from '../productos/entities/producto.entity';
import { Proveedor } from '../proveedores/entities/proveedor.entity';
import { Compra } from './entities/compra.entity';
import { DetalleCompra } from './entities/detalle-compra.entity';
import { CreateCompraDto } from './dto/create-compra.dto';

@Injectable()
export class ComprasService {
  constructor(
    @InjectRepository(Compra)
    private readonly comprasRepository: Repository<Compra>,
    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreateCompraDto, usuarioId: number): Promise<Compra> {
    return this.dataSource.transaction(async (manager) => {
      const proveedor = await manager.getRepository(Proveedor).findOneBy({
        id: dto.proveedorId,
        estado: true,
      });
      if (!proveedor) {
        throw new NotFoundException('El proveedor no existe o está inactivo');
      }

      const productoRepository = manager.getRepository(Producto);
      const detalleData: Array<{
        productoId: number;
        cantidad: number;
        costoUnitario: number;
        subtotal: number;
      }> = [];
      for (const item of dto.items) {
        const producto = await productoRepository.findOne({
          where: { id: item.productoId, estado: true },
          lock: { mode: 'pessimistic_write' },
        });
        if (!producto) {
          throw new NotFoundException(
            `El producto ${item.productoId} no existe o está inactivo`,
          );
        }
        const costoUnitario = Number(item.costoUnitario);
        const subtotal = Number((costoUnitario * item.cantidad).toFixed(2));
        detalleData.push({
          productoId: producto.id,
          cantidad: item.cantidad,
          costoUnitario,
          subtotal,
        });
        producto.stock += item.cantidad;
        await productoRepository.save(producto);
      }

      const total = Number(
        detalleData.reduce((sum, item) => sum + item.subtotal, 0).toFixed(2),
      );
      if (!Number.isFinite(total) || total > 99999999.99) {
        throw new BadRequestException('El total de la compra supera el límite permitido');
      }
      const compraRepository = manager.getRepository(Compra);
      const compra = await compraRepository.save(
        compraRepository.create({
          correlativo: `CMP-${randomBytes(8).toString('hex').toUpperCase()}`,
          proveedorId: proveedor.id,
          usuarioId,
          total,
          estado: 'COMPLETADA',
        }),
      );
      const detalleRepository = manager.getRepository(DetalleCompra);
      await detalleRepository.save(
        detalleData.map((item) =>
          detalleRepository.create({ ...item, compraId: compra.id }),
        ),
      );
      return this.findOneWith(manager, compra.id);
    });
  }

  findAll(): Promise<Compra[]> {
    return this.comprasRepository.find({
      relations: {
        proveedor: true,
        usuario: true,
        detalles: { producto: true },
      },
      order: { fecha: 'DESC' },
    });
  }

  async findOne(id: number): Promise<Compra> {
    const compra = await this.comprasRepository.findOne({
      where: { id },
      relations: {
        proveedor: true,
        usuario: true,
        detalles: { producto: true },
      },
    });
    if (!compra) throw new NotFoundException('La compra no existe');
    return compra;
  }

  async cancel(id: number): Promise<Compra> {
    return this.dataSource.transaction(async (manager) => {
      const compraRepository = manager.getRepository(Compra);
      const compra = await compraRepository.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!compra) throw new NotFoundException('La compra no existe');
      if (compra.estado !== 'COMPLETADA') {
        throw new ConflictException('Solo se pueden anular compras completadas');
      }

      const detalles = await manager
        .getRepository(DetalleCompra)
        .findBy({ compraId: compra.id });
      const productoRepository = manager.getRepository(Producto);
      for (const detalle of detalles) {
        const producto = await productoRepository.findOne({
          where: { id: detalle.productoId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!producto) {
          throw new NotFoundException(
            `No se puede ajustar el stock del producto ${detalle.productoId}`,
          );
        }
        if (producto.stock < detalle.cantidad) {
          throw new ConflictException(
            `No se puede anular la compra: stock insuficiente para retirar ${detalle.cantidad} unidades de ${producto.nombre}`,
          );
        }
        producto.stock -= detalle.cantidad;
        await productoRepository.save(producto);
      }
      compra.estado = 'ANULADA';
      await compraRepository.save(compra);
      return this.findOneWith(manager, compra.id);
    });
  }

  private findOneWith(
    manager: EntityManager,
    id: number,
  ): Promise<Compra> {
    return manager.getRepository(Compra).findOneOrFail({
      where: { id },
      relations: {
        proveedor: true,
        usuario: true,
        detalles: { producto: true },
      },
    });
  }
}
