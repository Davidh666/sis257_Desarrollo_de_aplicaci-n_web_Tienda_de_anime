import { Test } from '@nestjs/testing';
import { createServiceMock } from '../common/testing/mocks';
import { VentasController } from './ventas.controller';
import { VentasService } from './ventas.service';

describe('VentasController', () => {
  const service = createServiceMock<
    VentasService,
    | 'create'
    | 'createPedido'
    | 'reporteDiario'
    | 'findAll'
    | 'findOne'
    | 'update'
    | 'updateEstado'
    | 'remove'
  >([
    'create',
    'createPedido',
    'reporteDiario',
    'findAll',
    'findOne',
    'update',
    'updateEstado',
    'remove',
  ]);
  let controller: VentasController;
  const request = (id: number, rol: string) =>
    ({ user: { id, rol } }) as never;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [VentasController],
      providers: [{ provide: VentasService, useValue: service }],
    }).compile();
    controller = module.get(VentasController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('passes the authenticated seller ID when creating a sale', async () => {
    const dto = {
      clienteId: 3,
      metodoPago: 'QR',
      montoRecibido: 25,
      cambio: 0,
      items: [{ productoId: 4, cantidad: 2 }],
    };
    service.create.mockResolvedValue({ detalles: [] } as never);
    await controller.create(dto, request(8, 'VENDEDOR'));
    expect(service.create).toHaveBeenCalledWith(dto, 8);
  });

  it('uses the authenticated identity for order creation and listing', async () => {
    const dto = { items: [{ productoId: 4, cantidad: 2 }] };
    service.createPedido.mockResolvedValue({ detalles: [] } as never);
    service.findAll.mockResolvedValue([]);
    await controller.createPedido(dto, request(3, 'CLIENTE'));
    await controller.findAll(request(8, 'VENDEDOR'));
    expect(service.createPedido).toHaveBeenCalledWith(dto, 3);
    expect(service.findAll).toHaveBeenCalledWith(8, 'VENDEDOR');
  });

  it('hides purchase costs from non-administrator sale responses', async () => {
    const sale = {
      id: 12,
      detalles: [
        {
          id: 3,
          costoUnitario: 7,
          producto: { id: 4, precioCompra: 6, precioVenta: 10 },
        },
      ],
    };
    service.findOne.mockResolvedValue(sale as never);

    await expect(controller.findOne('12', request(8, 'VENDEDOR'))).resolves.toEqual({
      id: 12,
      detalles: [{ id: 3, producto: { id: 4, precioVenta: 10 } }],
    });
  });

  it('forwards the daily report date filters', () => {
    const query = { fechaInicio: '2026-12-01', fechaFin: '2026-12-05' };
    void controller.reporteDiario(query);
    expect(service.reporteDiario).toHaveBeenCalledWith(query);
  });

  it('converts sale IDs and forwards identity, role and update DTOs', async () => {
    const requestUser = request(8, 'VENDEDOR');
    const updateDto = { estado: 'APROBADO' };
    const stateDto = { estado: 'RECHAZADO' };
    service.findOne.mockResolvedValue({ detalles: [] } as never);
    service.updateEstado.mockResolvedValue({ detalles: [] } as never);
    await controller.findOne('12', requestUser);
    void controller.update('12', updateDto);
    await controller.updateEstado('12', stateDto, requestUser);
    void controller.remove('12');

    expect(service.findOne).toHaveBeenCalledWith(12, 8, 'VENDEDOR');
    expect(service.update).toHaveBeenCalledWith(12, updateDto);
    expect(service.updateEstado).toHaveBeenCalledWith(12, stateDto);
    expect(service.remove).toHaveBeenCalledWith(12);
  });
});
