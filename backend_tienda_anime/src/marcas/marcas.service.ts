import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateMarcaDto } from './dto/create-marca.dto';
import { UpdateMarcaDto } from './dto/update-marca.dto';
import { Marca } from './entities/marca.entity';

@Injectable()
export class MarcasService {
  constructor(
    @InjectRepository(Marca)
    private readonly marcasRepository: Repository<Marca>,
  ) {}

  async create(dto: CreateMarcaDto): Promise<Marca> {
    if (await this.marcasRepository.findOneBy({ nombre: dto.nombre.trim() })) {
      throw new ConflictException('Ya existe una marca con ese nombre');
    }
    return this.marcasRepository.save(
      this.marcasRepository.create({
        nombre: dto.nombre.trim(),
        tipo: dto.tipo ?? 'FRANQUICIA',
        estado: dto.estado ?? true,
      }),
    );
  }

  findAll(): Promise<Marca[]> {
    return this.marcasRepository.find({ order: { nombre: 'ASC' } });
  }

  async findOne(id: number): Promise<Marca> {
    const marca = await this.marcasRepository.findOneBy({ id });
    if (!marca) throw new NotFoundException('La marca no existe');
    return marca;
  }

  async update(id: number, dto: UpdateMarcaDto): Promise<Marca> {
    const marca = await this.findOne(id);
    if (dto.nombre && dto.nombre.trim() !== marca.nombre) {
      const duplicate = await this.marcasRepository.findOneBy({
        nombre: dto.nombre.trim(),
      });
      if (duplicate) throw new ConflictException('Ya existe una marca con ese nombre');
    }
    Object.assign(marca, dto, dto.nombre ? { nombre: dto.nombre.trim() } : {});
    return this.marcasRepository.save(marca);
  }

  async remove(id: number): Promise<void> {
    const marca = await this.findOne(id);
    await this.marcasRepository.remove(marca);
  }
}
