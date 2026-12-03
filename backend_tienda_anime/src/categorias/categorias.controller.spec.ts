import { Test } from '@nestjs/testing';
import { createServiceMock } from '../common/testing/mocks';
import { CategoriasController } from './categorias.controller';
import { CategoriasService } from './categorias.service';

describe('CategoriasController', () => {
  const service = createServiceMock<
    CategoriasService,
    'create' | 'findAll' | 'findOne' | 'update' | 'remove'
  >(['create', 'findAll', 'findOne', 'update', 'remove']);
  let controller: CategoriasController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [CategoriasController],
      providers: [{ provide: CategoriasService, useValue: service }],
    }).compile();
    controller = module.get(CategoriasController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates create and list calls', () => {
    const dto = { nombre: 'Figuras' };
    void controller.create(dto);
    void controller.findAll();
    expect(service.create).toHaveBeenCalledWith(dto);
    expect(service.findAll).toHaveBeenCalledWith();
  });

  it('converts route IDs to numbers for find, update and remove', () => {
    const dto = { nombre: 'Manga' };
    void controller.findOne('4');
    void controller.update('4', dto);
    void controller.remove('4');
    expect(service.findOne).toHaveBeenCalledWith(4);
    expect(service.update).toHaveBeenCalledWith(4, dto);
    expect(service.remove).toHaveBeenCalledWith(4);
  });
});
