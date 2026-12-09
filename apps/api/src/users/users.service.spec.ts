import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { makeUser, UID1 } from '../test/fixtures';
import { mockRepo, MockRepo } from '../test/mock-data-source';
import { User } from './user.entity';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let repo: MockRepo;
  let qb: Record<string, jest.Mock>;

  beforeEach(async () => {
    repo = mockRepo();
    qb = {};
    for (const m of ['where', 'andWhere', 'orderBy', 'take', 'addSelect']) {
      qb[m] = jest.fn().mockReturnValue(qb);
    }
    qb.getMany = jest.fn().mockResolvedValue([]);
    qb.getOne = jest.fn().mockResolvedValue(null);
    (repo as unknown as Record<string, jest.Mock>).createQueryBuilder = jest
      .fn()
      .mockReturnValue(qb);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: repo },
      ],
    }).compile();
    service = module.get(UsersService);
  });

  it('findById throws NotFound for an unknown id', async () => {
    await expect(service.findById(UID1)).rejects.toThrow(NotFoundException);
  });

  describe('assertAvailable', () => {
    it('reports a taken email', async () => {
      repo.findOne.mockResolvedValue(makeUser({ email: 'a@b.fr' }));
      await expect(service.assertAvailable('a@b.fr', 'x')).rejects.toThrow(
        'Email already in use',
      );
    });

    it('reports a taken username', async () => {
      repo.findOne.mockResolvedValue(makeUser({ email: 'other@b.fr' }));
      await expect(service.assertAvailable('a@b.fr', 'alice')).rejects.toThrow(
        'Username already taken',
      );
    });
  });

  it('create hashes the password with bcrypt', async () => {
    repo.save.mockImplementation((u: User) =>
      Promise.resolve({ ...u, id: UID1 }),
    );
    repo.findOne.mockResolvedValue(makeUser());
    await service.create({
      email: 'a@b.fr',
      username: 'alice',
      firstName: 'A',
      lastName: 'L',
      password: 'Str0ng-Password!',
    });
    const saved = repo.save.mock.calls[0][0] as User;
    expect(saved.password).toMatch(/^\$2[aby]\$12\$/);
  });

  describe('update', () => {
    it('refuses a username already used by someone else', async () => {
      repo.findOne.mockResolvedValue(makeUser());
      repo.exists.mockResolvedValue(true);
      await expect(service.update(UID1, { username: 'bob' })).rejects.toThrow(
        ConflictException,
      );
    });

    it('merges the fields and returns the reloaded user', async () => {
      repo.findOne.mockResolvedValue(makeUser({ firstName: 'Alicia' }));
      const res = await service.update(UID1, { firstName: 'Alicia' });
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ firstName: 'Alicia' }),
      );
      expect(res.firstName).toBe('Alicia');
    });
  });

  it('search excludes the requester, is bounded and escapes LIKE wildcards', async () => {
    await service.search(UID1, '50%_off');
    expect(qb.where).toHaveBeenCalledWith('u.id <> :requesterId', {
      requesterId: UID1,
    });
    expect(qb.take).toHaveBeenCalledWith(20);
    const calls = qb.andWhere.mock.calls as unknown[][];
    const brackets = calls.find(([arg]) => typeof arg === 'object')?.[0] as {
      whereFactory: (q: unknown) => void;
    };
    const inner = {
      where: jest.fn().mockReturnThis(),
      orWhere: jest.fn().mockReturnThis(),
    };
    brackets.whereFactory(inner);
    expect(inner.where).toHaveBeenCalledWith('u.username ILIKE :pattern', {
      pattern: '%50\\%\\_off%',
    });
  });
});
