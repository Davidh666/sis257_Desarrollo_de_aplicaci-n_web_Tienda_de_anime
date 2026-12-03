import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateProductoDto } from './dto/create-producto.dto';
import { UpdateProductoDto } from './dto/update-producto.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Producto } from './entities/producto.entity';
import { Categoria } from '../categorias/entities/categoria.entity';
import { Marca } from '../marcas/entities/marca.entity';
import { QueryFailedError, Repository } from 'typeorm';
import { DetalleVenta } from '../detalle_ventas/entities/detalle_venta.entity';
import { DetalleCompra } from '../compras/entities/detalle-compra.entity';

@Injectable()
export class ProductosService {
  constructor(
    @InjectRepository(Producto)
    private productosRepository: Repository<Producto>,
    @InjectRepository(Categoria)
    private categoriasRepository: Repository<Categoria>,
    @InjectRepository(Marca)
    private marcasRepository: Repository<Marca>,
    @InjectRepository(DetalleVenta)
    private detalleVentasRepository: Repository<DetalleVenta>,
    @InjectRepository(DetalleCompra)
    private detalleComprasRepository: Repository<DetalleCompra>,
  ) {}

  async create(createProductoDto: CreateProductoDto): Promise<Producto> {
    const codigo = createProductoDto.codigo.trim();
    const productoExistente = await this.productosRepository.findOneBy({
      codigo,
    });
    if (productoExistente) {
      throw new ConflictException('El código del producto ya está registrado');
    }

    const categoria = await this.categoriasRepository.findOneBy({
      id: createProductoDto.categoriaId,
    });
    if (!categoria) {
      throw new NotFoundException('La categoría especificada no existe');
    }

    if (createProductoDto.marcaId) {
      const marca = await this.marcasRepository.findOneBy({
        id: createProductoDto.marcaId,
        estado: true,
      });
      if (!marca) {
        throw new NotFoundException(
          'La marca especificada no existe o está inactiva',
        );
      }
    }

    const producto = this.productosRepository.create(createProductoDto);
    producto.codigo = codigo;
    return this.saveProduct(producto);
  }

  async findAll(
    categoriaFilter?: string,
    marcaFilter?: string,
  ): Promise<Producto[]> {
    const categoriaId = this.parseFilter(categoriaFilter, 'categoría');
    const marcaId = this.parseFilter(marcaFilter, 'marca');
    return this.productosRepository.find({
      where: {
        ...(categoriaId === undefined ? {} : { categoriaId }),
        ...(marcaId === undefined ? {} : { marcaId }),
      },
      relations: { categoria: true, marca: true },
      order: { nombre: 'ASC' },
    });
  }

  async findOne(id: number): Promise<Producto> {
    const producto = await this.productosRepository.findOne({
      where: { id },
      relations: { categoria: true, marca: true },
    });
    if (!producto) throw new NotFoundException('El Producto no existe');
    return producto;
  }

  async update(id: number, updateProductoDto: UpdateProductoDto): Promise<Producto> {
    const producto = await this.findOne(id);

    // Si se intenta cambiar la categoría, verificar que exista
    if (updateProductoDto.codigo !== undefined) {
      const codigo = updateProductoDto.codigo.trim();
      const existingProduct = await this.productosRepository.findOneBy({
        codigo,
      });
      if (existingProduct && existingProduct.id !== id) {
        throw new ConflictException('El código del producto ya está registrado');
      }
      updateProductoDto.codigo = codigo;
    }

    if (updateProductoDto.categoriaId !== undefined) {
      const categoria = await this.categoriasRepository.findOneBy({
        id: updateProductoDto.categoriaId,
      });
      if (!categoria) {
        throw new NotFoundException('La categoría especificada no existe');
      }
    }

    if (updateProductoDto.marcaId) {
      const marca = await this.marcasRepository.findOneBy({
        id: updateProductoDto.marcaId,
        estado: true,
      });
      if (!marca) {
        throw new NotFoundException(
          'La marca especificada no existe o está inactiva',
        );
      }
    }

    Object.assign(producto, updateProductoDto);
    return this.saveProduct(producto);
  }

  async remove(id: number): Promise<Producto> {
    const producto = await this.findOne(id);
    const [saleDetail, purchaseDetail] = await Promise.all([
      this.detalleVentasRepository.findOneBy({ productoId: id }),
      this.detalleComprasRepository.findOneBy({ productoId: id }),
    ]);
    if (saleDetail || purchaseDetail) {
      throw new ConflictException(
        'No se puede eliminar un producto con movimientos asociados; desactívalo para conservar el historial',
      );
    }
    return this.productosRepository.remove(producto);
  }

  private async saveProduct(producto: Producto): Promise<Producto> {
    try {
      return await this.productosRepository.save(producto);
    } catch (error: unknown) {
      if (this.isDuplicateCodeViolation(error)) {
        throw new ConflictException('El código del producto ya está registrado');
      }
      throw error;
    }
  }

  private isDuplicateCodeViolation(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) return false;
    const driverError: unknown = error.driverError;
    if (typeof driverError !== 'object' || driverError === null) return false;
    if (!('code' in driverError) || driverError.code !== '23505') return false;
    const constraint =
      'constraint' in driverError && typeof driverError.constraint === 'string'
        ? driverError.constraint
        : '';
    const detail =
      'detail' in driverError && typeof driverError.detail === 'string'
        ? driverError.detail
        : '';
    return `${constraint} ${detail}`.toLowerCase().includes('codigo');
  }

  private parseFilter(
    value: string | undefined,
    label: string,
  ): number | undefined {
    if (value === undefined) return undefined;
    if (!/^[1-9]\d*$/.test(value)) {
      throw new BadRequestException(
        `El filtro de ${label} debe ser un ID entero positivo`,
      );
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed)) {
      throw new BadRequestException(
        `El filtro de ${label} debe ser un ID entero válido`,
      );
    }
    return parsed;
  }
}