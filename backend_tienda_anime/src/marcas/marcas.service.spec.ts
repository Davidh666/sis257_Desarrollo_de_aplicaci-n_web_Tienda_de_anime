import { ConflictException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { createRepositoryMock } from '../common/testing/mocks';
import { Marca } from './entities/marca.entity';
import { MarcasService } from './marcas.service';

describe('MarcasService', () => {
  const repository = createRepositoryMock<Marca>();
  let service: MarcasService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        MarcasService,
        { provide: getRepositoryToken(Marca), useValue: repository },
      ],
    }).compile();
    service = module.get(MarcasService);
  });

  it('trims a unique brand name and applies defaults', async () => {
    const brand = { id: 2, nombre: 'Shueisha', tipo: 'FRANQUICIA', estado: true } as Marca;
    repository.findOneBy.mockResolvedValue(null);
    repository.create.mockReturnValue(brand);
    repository.save.mockResolvedValue(brand);

    await expect(service.create({ nombre: ' Shueisha ' })).resolves.toBe(brand);
    expect(repository.create).toHaveBeenCalledWith({
      nombre: 'Shueisha',
      tipo: 'FRANQUICIA',
      estado: true,
    });
  });

  it('rejects duplicate names and updates without a duplicate', async () => {
    repository.findOneBy.mockResolvedValueOnce({
      id: 2,
      nombre: 'Shueisha',
    });
    await expect(service.create({ nombre: 'Shueisha' })).rejects.toBeInstanceOf(
      ConflictException,
    );

    const brand = { id: 2, nombre: 'Shueisha' } as Marca;
    repository.findOneBy
      .mockResolvedValueOnce(brand)
      .mockResolvedValueOnce(null);
    repository.save.mockResolvedValue(brand);
    await expect(service.update(2, { nombre: 'Shogakukan' })).resolves.toBe(brand);
    expect(brand.nombre).toBe('Shogakukan');
  });

  it('rejects updates with a duplicate name and missing brand IDs', async () => {
    repository.findOneBy
      .mockResolvedValueOnce({ id: 2, nombre: 'Shueisha' } as Marca)
      .mockResolvedValueOnce({ id: 3, nombre: 'Shogakukan' })
      .mockResolvedValueOnce(null);
    await expect(service.update(2, { nombre: ' Shogakukan ' })).rejects.toBeInstanceOf(
      ConflictException,
    );
    await expect(service.findOne(9)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists brands and removes an existing brand', async () => {
    const brand = { id: 2, nombre: 'Shueisha' } as Marca;
    repository.find.mockResolvedValue([brand]);
    repository.findOneBy.mockResolvedValue(brand);

    await expect(service.findAll()).resolves.toEqual([brand]);
    await expect(service.remove(2)).resolves.toBeUndefined();
    expect(repository.remove).toHaveBeenCalledWith(brand);
  });
});
