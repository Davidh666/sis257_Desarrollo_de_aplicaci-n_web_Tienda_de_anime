export interface QueryBuilderMock {
  addSelect: jest.Mock;
  addOrderBy: jest.Mock;
  addGroupBy: jest.Mock;
  andHaving: jest.Mock;
  andWhere: jest.Mock;
  cache: jest.Mock;
  distinct: jest.Mock;
  delete: jest.Mock;
  execute: jest.Mock;
  from: jest.Mock;
  getCount: jest.Mock;
  getMany: jest.Mock;
  getManyAndCount: jest.Mock;
  getOne: jest.Mock;
  getRawMany: jest.Mock;
  getRawOne: jest.Mock;
  getRawAndEntities: jest.Mock;
  groupBy: jest.Mock;
  having: jest.Mock;
  innerJoin: jest.Mock;
  innerJoinAndSelect: jest.Mock;
  insert: jest.Mock;
  leftJoin: jest.Mock;
  leftJoinAndSelect: jest.Mock;
  limit: jest.Mock;
  offset: jest.Mock;
  orHaving: jest.Mock;
  orWhere: jest.Mock;
  orderBy: jest.Mock;
  relation: jest.Mock;
  restore: jest.Mock;
  select: jest.Mock;
  set: jest.Mock;
  setParameter: jest.Mock;
  setParameters: jest.Mock;
  setLock: jest.Mock;
  setOnLocked: jest.Mock;
  skip: jest.Mock;
  softDelete: jest.Mock;
  take: jest.Mock;
  update: jest.Mock;
  useTransaction: jest.Mock;
  values: jest.Mock;
  whereInIds: jest.Mock;
  withDeleted: jest.Mock;
  where: jest.Mock;
}

export function createQueryBuilderMock(): QueryBuilderMock {
  const queryBuilder: QueryBuilderMock = {
    addSelect: jest.fn(),
    addOrderBy: jest.fn(),
    addGroupBy: jest.fn(),
    andHaving: jest.fn(),
    andWhere: jest.fn(),
    cache: jest.fn(),
    distinct: jest.fn(),
    delete: jest.fn(),
    execute: jest.fn(),
    from: jest.fn(),
    getCount: jest.fn(),
    getMany: jest.fn(),
    getManyAndCount: jest.fn(),
    getOne: jest.fn(),
    getRawMany: jest.fn(),
    getRawOne: jest.fn(),
    getRawAndEntities: jest.fn(),
    groupBy: jest.fn(),
    having: jest.fn(),
    innerJoin: jest.fn(),
    innerJoinAndSelect: jest.fn(),
    insert: jest.fn(),
    leftJoin: jest.fn(),
    leftJoinAndSelect: jest.fn(),
    limit: jest.fn(),
    offset: jest.fn(),
    orHaving: jest.fn(),
    orWhere: jest.fn(),
    orderBy: jest.fn(),
    relation: jest.fn(),
    restore: jest.fn(),
    select: jest.fn(),
    set: jest.fn(),
    setParameter: jest.fn(),
    setParameters: jest.fn(),
    setLock: jest.fn(),
    setOnLocked: jest.fn(),
    skip: jest.fn(),
    softDelete: jest.fn(),
    take: jest.fn(),
    update: jest.fn(),
    useTransaction: jest.fn(),
    values: jest.fn(),
    whereInIds: jest.fn(),
    withDeleted: jest.fn(),
    where: jest.fn(),
  };

  for (const method of [
    'addGroupBy',
    'addSelect',
    'addOrderBy',
    'andHaving',
    'andWhere',
    'cache',
    'distinct',
    'delete',
    'from',
    'groupBy',
    'having',
    'innerJoin',
    'innerJoinAndSelect',
    'insert',
    'leftJoin',
    'leftJoinAndSelect',
    'limit',
    'offset',
    'orHaving',
    'orWhere',
    'orderBy',
    'relation',
    'restore',
    'select',
    'set',
    'setParameter',
    'setParameters',
    'setLock',
    'setOnLocked',
    'skip',
    'softDelete',
    'take',
    'update',
    'useTransaction',
    'values',
    'whereInIds',
    'withDeleted',
    'where',
  ] as const) {
    queryBuilder[method].mockReturnValue(queryBuilder);
  }

  return queryBuilder;
}

export function createRepositoryMock<T>() {
  return {
    clear: jest.fn(),
    average: jest.fn(),
    count: jest.fn(),
    countBy: jest.fn(),
    create: jest.fn((entity: T) => entity),
    createQueryBuilder: jest.fn(() => createQueryBuilderMock()),
    decrement: jest.fn(),
    delete: jest.fn(),
    exist: jest.fn(),
    exists: jest.fn(),
    find: jest.fn(),
    findAndCount: jest.fn(),
    findBy: jest.fn(),
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    findOneByOrFail: jest.fn(),
    findOneOrFail: jest.fn(),
    increment: jest.fn(),
    insert: jest.fn(),
    maximum: jest.fn(),
    merge: jest.fn(),
    minimum: jest.fn(),
    preload: jest.fn(),
    query: jest.fn(),
    recover: jest.fn(),
    remove: jest.fn(),
    restore: jest.fn(),
    save: jest.fn(),
    softDelete: jest.fn(),
    softRemove: jest.fn(),
    sum: jest.fn(),
    update: jest.fn(),
    upsert: jest.fn(),
  };
}

export function createServiceMock<
  T extends object,
  K extends keyof T,
>(methods: readonly K[]): Record<K, jest.Mock> {
  return Object.fromEntries(
    methods.map((method) => [method, jest.fn()]),
  ) as Record<K, jest.Mock>;
}
