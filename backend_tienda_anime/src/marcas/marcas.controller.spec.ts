import { Test } from '@nestjs/testing';
import { createServiceMock } from '../common/testing/mocks';
import { MarcasController } from './marcas.controller';
import { MarcasService } from './marcas.service';

describe('MarcasController', () => {
  const service = createServiceMock<
    MarcasService,
    'create' | 'findAll' | 'findOne' | 'update' | 'remove'
  >(['create', 'findAll', 'findOne', 'update', 'remove']);
  let controller: MarcasController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [MarcasController],
      providers: [{ provide: MarcasService, useValue: service }],
    }).compile();
    controller = module.get(MarcasController);
  });

  it('is defined and delegates create/list', () => {
    expect(controller).toBeDefined();
    const dto = { nombre: 'Shueisha' };
    void controller.create(dto);
    void controller.findAll();
    expect(service.create).toHaveBeenCalledWith(dto);
    expect(service.findAll).toHaveBeenCalledWith();
  });

  it('delegates detail, update and remove using parsed numeric IDs', () => {
    void controller.findOne(3);
    void controller.update(3, { nombre: 'Shogakukan' });
    void controller.remove(3);
    expect(service.findOne).toHaveBeenCalledWith(3);
    expect(service.update).toHaveBeenCalledWith(3, { nombre: 'Shogakukan' });
    expect(service.remove).toHaveBeenCalledWith(3);
  });
});
