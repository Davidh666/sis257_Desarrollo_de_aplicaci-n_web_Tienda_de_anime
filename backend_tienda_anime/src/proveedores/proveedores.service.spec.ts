import { ConflictException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { createRepositoryMock } from '../common/testing/mocks';
import { Compra } from '../compras/entities/compra.entity';
import { Proveedor } from './entities/proveedor.entity';
import { ProveedoresService } from './proveedores.service';

describe('ProveedoresService', () => {
  const proveedoresRepository = createRepositoryMock<Proveedor>();
  const comprasRepository = createRepositoryMock<Compra>();
  let service: ProveedoresService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        ProveedoresService,
        { provide: getRepositoryToken(Proveedor), useValue: proveedoresRepository },
        { provide: getRepositoryToken(Compra), useValue: comprasRepository },
      ],
    }).compile();
    service = module.get(ProveedoresService);
  });

  it('creates and lists suppliers', async () => {
    const dto = { nombre: 'Distribuidora' };
    const supplier = { id: 1, ...dto } as Proveedor;
    proveedoresRepository.create.mockReturnValue(supplier);
    proveedoresRepository.save.mockResolvedValue(supplier);
    proveedoresRepository.find.mockResolvedValue([supplier]);

    await expect(service.create(dto)).resolves.toBe(supplier);
    expect(proveedoresRepository.create).toHaveBeenCalledWith(dto);
    await expect(service.findAll()).resolves.toEqual([supplier]);
  });

  it('updates and finds suppliers or throws NotFoundException', async () => {
    const supplier = { id: 1, nombre: 'Original' } as Proveedor;
    proveedoresRepository.findOneBy
      .mockResolvedValueOnce(supplier)
      .mockResolvedValueOnce(null);
    proveedoresRepository.save.mockResolvedValue(supplier);

    await expect(service.update(1, { nombre: 'Actualizado' })).resolves.toBe(
      supplier,
    );
    expect(supplier.nombre).toBe('Actualizado');
    await expect(service.findOne(9)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('prevents removing suppliers linked to a purchase', async () => {
    proveedoresRepository.findOneBy.mockResolvedValue({ id: 1 } as Proveedor);
    comprasRepository.findOneBy.mockResolvedValue({ id: 7 } as Compra);

    await expect(service.remove(1)).rejects.toBeInstanceOf(ConflictException);
    expect(proveedoresRepository.remove).not.toHaveBeenCalled();
  });

  it('removes an unreferenced supplier', async () => {
    const supplier = { id: 1 } as Proveedor;
    proveedoresRepository.findOneBy.mockResolvedValue(supplier);
    comprasRepository.findOneBy.mockResolvedValue(null);

    await expect(service.remove(1)).resolves.toBeUndefined();
    expect(proveedoresRepository.remove).toHaveBeenCalledWith(supplier);
  });
});
