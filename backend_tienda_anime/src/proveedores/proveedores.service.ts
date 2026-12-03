import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Compra } from '../compras/entities/compra.entity';
import { CreateProveedorDto } from './dto/create-proveedor.dto';
import { UpdateProveedorDto } from './dto/update-proveedor.dto';
import { Proveedor } from './entities/proveedor.entity';

@Injectable()
export class ProveedoresService {
  constructor(
    @InjectRepository(Proveedor)
    private readonly proveedoresRepository: Repository<Proveedor>,
    @InjectRepository(Compra)
    private readonly comprasRepository: Repository<Compra>,
  ) {}

  create(dto: CreateProveedorDto): Promise<Proveedor> {
    return this.proveedoresRepository.save(this.proveedoresRepository.create(dto));
  }

  findAll(): Promise<Proveedor[]> {
    return this.proveedoresRepository.find({ order: { nombre: 'ASC' } });
  }

  async findOne(id: number): Promise<Proveedor> {
    const proveedor = await this.proveedoresRepository.findOneBy({ id });
    if (!proveedor) throw new NotFoundException('El proveedor no existe');
    return proveedor;
  }

  async update(id: number, dto: UpdateProveedorDto): Promise<Proveedor> {
    const proveedor = await this.findOne(id);
    Object.assign(proveedor, dto);
    return this.proveedoresRepository.save(proveedor);
  }

  async remove(id: number): Promise<void> {
    const proveedor = await this.findOne(id);
    if (await this.comprasRepository.findOneBy({ proveedorId: id })) {
      throw new ConflictException(
        'No se puede eliminar un proveedor asociado a compras registradas; desactívalo en su lugar',
      );
    }
    await this.proveedoresRepository.remove(proveedor);
  }
}
