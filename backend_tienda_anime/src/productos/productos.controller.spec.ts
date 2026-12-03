import { Test } from '@nestjs/testing';
import { createServiceMock } from '../common/testing/mocks';
import { ProductosController } from './productos.controller';
import { ProductosService } from './productos.service';

describe('ProductosController', () => {
  const service = createServiceMock<
    ProductosService,
    'create' | 'findAll' | 'findOne' | 'update' | 'remove'
  >(['create', 'findAll', 'findOne', 'update', 'remove']);
  let controller: ProductosController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [ProductosController],
      providers: [{ provide: ProductosService, useValue: service }],
    }).compile();
    controller = module.get(ProductosController);
  });

  const request = (rol: string) =>
    ({ user: { rol } }) as never;

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates product creation and forwards both optional filters', async () => {
    const dto = {
      codigo: 'FIG-01',
      nombre: 'Figura',
      precioCompra: 10,
      precioVenta: 20,
      categoriaId: 1,
    };
    service.findAll.mockResolvedValue([]);
    void controller.create(dto);
    await controller.findAll(request('ADMINISTRADOR'), '2', '4');
    expect(service.create).toHaveBeenCalledWith(dto);
    expect(service.findAll).toHaveBeenCalledWith('2', '4');
  });

  it('hides product purchase costs from non-administrator catalog responses', async () => {
    service.findAll.mockResolvedValue([
      { id: 1, precioCompra: 10, precioVenta: 20 } as never,
    ]);

    await expect(
      controller.findAll(request('CLIENTE')),
    ).resolves.toEqual([{ id: 1, precioVenta: 20 }]);
  });

  it('converts route IDs to numbers for find, update and remove', async () => {
    const dto = { nombre: 'Figura actualizada' };
    service.findOne.mockResolvedValue({ id: 7 } as never);
    await controller.findOne('7', request('ADMINISTRADOR'));
    void controller.update('7', dto);
    void controller.remove('7');
    expect(service.findOne).toHaveBeenCalledWith(7);
    expect(service.update).toHaveBeenCalledWith(7, dto);
    expect(service.remove).toHaveBeenCalledWith(7);
  });
});
