import { Test } from '@nestjs/testing';
import { createServiceMock } from '../common/testing/mocks';
import { ProveedoresController } from './proveedores.controller';
import { ProveedoresService } from './proveedores.service';

describe('ProveedoresController', () => {
  const service = createServiceMock<
    ProveedoresService,
    'create' | 'findAll' | 'findOne' | 'update' | 'remove'
  >(['create', 'findAll', 'findOne', 'update', 'remove']);
  let controller: ProveedoresController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [ProveedoresController],
      providers: [{ provide: ProveedoresService, useValue: service }],
    }).compile();
    controller = module.get(ProveedoresController);
  });

  it('is defined and delegates create/list', () => {
    expect(controller).toBeDefined();
    const dto = { nombre: 'Distribuidora' };
    void controller.create(dto);
    void controller.findAll();
    expect(service.create).toHaveBeenCalledWith(dto);
    expect(service.findAll).toHaveBeenCalledWith();
  });

  it('delegates find, update and remove with parsed IDs', () => {
    void controller.findOne(5);
    void controller.update(5, { nombre: 'Actualizado' });
    void controller.remove(5);
    expect(service.findOne).toHaveBeenCalledWith(5);
    expect(service.update).toHaveBeenCalledWith(5, { nombre: 'Actualizado' });
    expect(service.remove).toHaveBeenCalledWith(5);
  });
});
