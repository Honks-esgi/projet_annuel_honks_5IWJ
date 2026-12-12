import { jest } from '@jest/globals';

export type MockRepo = {
  find: jest.Mock<(...args: any[]) => any>;
  findOne: jest.Mock<(...args: any[]) => any>;
  save: jest.Mock<(...args: any[]) => any>;
  create: jest.Mock<(...args: any[]) => any>;
  update: jest.Mock<(...args: any[]) => any>;
  delete: jest.Mock<(...args: any[]) => any>;
  count: jest.Mock<(...args: any[]) => any>;
  exists: jest.Mock<(...args: any[]) => any>;
};

export function mockRepo(): MockRepo {
  return {
    find: jest.fn<(...args: any[]) => any>().mockResolvedValue([]),
    findOne: jest.fn<(...args: any[]) => any>().mockResolvedValue(null),
    save: jest.fn<(...args: any[]) => any>((x: unknown) => Promise.resolve(x)),
    create: jest.fn<(...args: any[]) => any>((x: unknown) => x),
    update: jest.fn<(...args: any[]) => any>().mockResolvedValue({}),
    delete: jest.fn<(...args: any[]) => any>().mockResolvedValue({}),
    count: jest.fn<(...args: any[]) => any>().mockResolvedValue(0),
    exists: jest.fn<(...args: any[]) => any>().mockResolvedValue(false),
  };
}

type MockDataSource = {
  em: { getRepository: (entity: unknown) => MockRepo };
  getRepository: (entity: unknown) => MockRepo;
  transaction: (
    cb: (manager: { getRepository: (entity: unknown) => MockRepo }) => unknown,
  ) => unknown;
};

export function mockDataSource(repos: Map<unknown, MockRepo>): MockDataSource {
  const getRepository = (entity: unknown) => {
    const repo = repos.get(entity);
    if (!repo) throw new Error(`No mock repository for ${String(entity)}`);
    return repo;
  };
  const em = { getRepository };
  return {
    em,
    getRepository,
    transaction: jest.fn((cb: (manager: typeof em) => unknown) => cb(em)),
  };
}
