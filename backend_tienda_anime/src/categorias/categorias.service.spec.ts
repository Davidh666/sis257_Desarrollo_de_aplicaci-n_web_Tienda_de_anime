import { ConflictException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { createRepositoryMock } from '../common/testing/mocks';
import { Categoria } from './entities/categoria.entity';
import { CategoriasService } from './categorias.service';

describe('CategoriasService', () => {
  const repository = createRepositoryMock<Categoria>();
  let service: CategoriasService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        CategoriasService,
        { provide: getRepositoryToken(Categoria), useValue: repository },
      ],
    }).compile();
    service = module.get(CategoriasService);
  });

  it('creates a category when its name is unique', async () => {
    const dto = { nombre: 'Figuras' };
    const category = { id: 1, ...dto } as Categoria;
    repository.findOneBy.mockResolvedValue(null);
    repository.create.mockReturnValue(category);
    repository.save.mockResolvedValue(category);

    await expect(service.create(dto)).resolves.toBe(category);
    expect(repository.findOneBy).toHaveBeenCalledWith({ nombre: dto.nombre });
    expect(repository.create).toHaveBeenCalledWith(dto);
    expect(repository.save).toHaveBeenCalledWith(category);
  });

  it('rejects duplicate category names', async () => {
    repository.findOneBy.mockResolvedValue({ id: 1, nombre: 'Figuras' });

    await expect(service.create({ nombre: 'Figuras' })).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('lists categories and finds an existing category', async () => {
    const categories = [{ id: 1, nombre: 'Figuras' }] as Categoria[];
    repository.find.mockResolvedValue(categories);
    repository.findOneBy.mockResolvedValue(categories[0]);

    await expect(service.findAll()).resolves.toBe(categories);
    await expect(service.findOne(1)).resolves.toBe(categories[0]);
  });

  it('throws NotFoundException for a missing category', async () => {
    repository.findOneBy.mockResolvedValue(null);

    await expect(service.findOne(9)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('updates and removes an existing category', async () => {
    const category = { id: 1, nombre: 'Figuras' } as Categoria;
    repository.findOneBy.mockResolvedValue(category);
    repository.save.mockResolvedValue(category);
    repository.remove.mockResolvedValue(category);

    await expect(service.update(1, { nombre: 'Manga' })).resolves.toBe(category);
    expect(category.nombre).toBe('Manga');
    await expect(service.remove(1)).resolves.toBe(category);
    expect(repository.remove).toHaveBeenCalledWith(category);
  });
});
