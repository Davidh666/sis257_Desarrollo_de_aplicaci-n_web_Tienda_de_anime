import { NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { createRepositoryMock } from '../common/testing/mocks';
import { DetalleVenta } from './entities/detalle_venta.entity';
import { DetalleVentasService } from './detalle_ventas.service';

describe('DetalleVentasService', () => {
  const repository = createRepositoryMock<DetalleVenta>();
  let service: DetalleVentasService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        DetalleVentasService,
        { provide: getRepositoryToken(DetalleVenta), useValue: repository },
      ],
    }).compile();
    service = module.get(DetalleVentasService);
  });

  it('creates and lists sale details', async () => {
    const dto = { ventaId: 2, productoId: 5, cantidad: 3 };
    const detail = { id: 1, ...dto } as DetalleVenta;
    repository.create.mockReturnValue(detail);
    repository.save.mockResolvedValue(detail);
    repository.find.mockResolvedValue([detail]);

    await expect(service.create(dto)).resolves.toBe(detail);
    expect(repository.create).toHaveBeenCalledWith(dto);
    await expect(service.findAll()).resolves.toEqual([detail]);
  });

  it('finds a detail and raises NotFoundException when it is missing', async () => {
    const detail = { id: 1 } as DetalleVenta;
    repository.findOneBy.mockResolvedValueOnce(detail).mockResolvedValueOnce(null);

    await expect(service.findOne(1)).resolves.toBe(detail);
    await expect(service.findOne(2)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('updates and removes an existing detail', async () => {
    const detail = { id: 1, cantidad: 2 } as DetalleVenta;
    repository.findOneBy.mockResolvedValue(detail);
    repository.save.mockResolvedValue(detail);
    repository.remove.mockResolvedValue(detail);

    await expect(service.update(1, { cantidad: 4 })).resolves.toBe(detail);
    expect(detail.cantidad).toBe(4);
    await expect(service.remove(1)).resolves.toBe(detail);
    expect(repository.remove).toHaveBeenCalledWith(detail);
  });
});
