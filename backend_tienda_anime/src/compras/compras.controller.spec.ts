import { Test } from '@nestjs/testing';
import { createServiceMock } from '../common/testing/mocks';
import { ComprasController } from './compras.controller';
import { ComprasService } from './compras.service';

describe('ComprasController', () => {
  const service = createServiceMock<
    ComprasService,
    'create' | 'findAll' | 'findOne' | 'cancel'
  >(['create', 'findAll', 'findOne', 'cancel']);
  let controller: ComprasController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [ComprasController],
      providers: [{ provide: ComprasService, useValue: service }],
    }).compile();
    controller = module.get(ComprasController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('passes the purchase data and authenticated user to create', () => {
    const dto = {
      proveedorId: 3,
      items: [{ productoId: 5, cantidad: 2, costoUnitario: 10 }],
    };
    void controller.create(dto, { user: { id: 8 } } as never);

    expect(service.create).toHaveBeenCalledWith(dto, 8);
  });

  it('delegates list, detail and annulment calls with numeric route IDs', () => {
    void controller.findAll();
    void controller.findOne(4);
    void controller.updateEstado(4, { estado: 'ANULADA' });

    expect(service.findAll).toHaveBeenCalledWith();
    expect(service.findOne).toHaveBeenCalledWith(4);
    expect(service.cancel).toHaveBeenCalledWith(4);
  });
});
