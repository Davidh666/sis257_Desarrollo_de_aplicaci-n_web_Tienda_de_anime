import {
  createQueryBuilderMock,
  createRepositoryMock,
  createServiceMock,
} from './mocks';

describe('shared test mocks', () => {
  it('supports chainable query-builder methods and query results', async () => {
    const queryBuilder = createQueryBuilderMock();
    queryBuilder.where('entity.id = :id', { id: 1 }).leftJoin('entity.items', 'item');
    queryBuilder.getOne.mockResolvedValue({ id: 1 });

    await expect(queryBuilder.getOne()).resolves.toEqual({ id: 1 });
    expect(queryBuilder.where).toHaveBeenCalledWith('entity.id = :id', {
      id: 1,
    });
    expect(queryBuilder.leftJoin).toHaveBeenCalledWith('entity.items', 'item');
  });

  it('provides repository methods and generated service spies', () => {
    const repository = createRepositoryMock<{ id: number }>();
    const service = createServiceMock<{ find: (id: number) => void }, 'find'>([
      'find',
    ]);

    expect(repository.find).toBeDefined();
    expect(repository.findOneBy).toBeDefined();
    expect(repository.save).toBeDefined();
    service.find(3);
    expect(service.find).toHaveBeenCalledWith(3);
  });
});
