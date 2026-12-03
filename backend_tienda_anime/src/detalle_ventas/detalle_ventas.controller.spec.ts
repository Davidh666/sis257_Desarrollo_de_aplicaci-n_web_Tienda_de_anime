import { Test } from '@nestjs/testing';
import { createServiceMock } from '../common/testing/mocks';
import { DetalleVentasController } from './detalle_ventas.controller';
import { DetalleVentasService } from './detalle_ventas.service';

describe('DetalleVentasController', () => {
  const service = createServiceMock<
    DetalleVentasService,
    'create' | 'findAll' | 'findOne' | 'update' | 'remove'
  >(['create', 'findAll', 'findOne', 'update', 'remove']);
  let controller: DetalleVentasController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [DetalleVentasController],
      providers: [{ provide: DetalleVentasService, useValue: service }],
    }).compile();
    controller = module.get(DetalleVentasController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates create and list calls', () => {
    const dto = { ventaId: 2, productoId: 5, cantidad: 3 };
    void controller.create(dto);
    void controller.findAll();
    expect(service.create).toHaveBeenCalledWith(dto);
    expect(service.findAll).toHaveBeenCalledWith();
  });

  it('converts route IDs to numbers for find, update and remove', () => {
    const dto = { cantidad: 4 };
    void controller.findOne('6');
    void controller.update('6', dto);
    void controller.remove('6');
    expect(service.findOne).toHaveBeenCalledWith(6);
    expect(service.update).toHaveBeenCalledWith(6, dto);
    expect(service.remove).toHaveBeenCalledWith(6);
  });
});
