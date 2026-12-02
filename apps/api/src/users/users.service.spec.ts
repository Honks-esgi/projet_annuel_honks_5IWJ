import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole, UserStatus } from './user.entity';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';

const mockUser = (): User => ({
  id: 'uuid-1',
  email: 'alex@example.com',
  username: 'AlexProGamer',
  firstName: 'Alex',
  lastName: 'Dupont',
  avatarUrl: null,
  status: UserStatus.ONLINE,
  role: UserRole.USER,
  isActive: true,
  birthDate: null,
  lastLoginAt: null,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
});

type MockRepo = Partial<Record<keyof Repository<User>, jest.Mock>>;

const createMockRepo = (): MockRepo => ({
  findOneOrFail: jest.fn(),
  find: jest.fn(),
  save: jest.fn(),
  createQueryBuilder: jest.fn(),
});

describe('UsersService', () => {
  let service: UsersService;
  let repo: MockRepo;

  beforeEach(async () => {
    repo = createMockRepo();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: repo },
      ],
    }).compile();
    service = module.get(UsersService);
  });

  describe('findById', () => {
    it('returns user when found', async () => {
      const user = mockUser();
      repo.findOneOrFail!.mockResolvedValue(user);
      const result = await service.findById('uuid-1');
      expect(result).toBe(user);
    });

    it('throws NotFoundException when user does not exist', async () => {
      repo.findOneOrFail!.mockRejectedValue(new Error('not found'));
      await expect(service.findById('unknown')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('merges dto fields and returns refetched user', async () => {
      const user = mockUser();
      const updated = { ...user, username: 'NewName' };
      repo
        .findOneOrFail!.mockResolvedValueOnce(user) // findById inside update
        .mockResolvedValueOnce(updated); // findById after save
      repo.save!.mockResolvedValue(updated);

      const dto: UpdateUserDto = { username: 'NewName' };
      const result = await service.update('uuid-1', dto);
      expect(result.username).toBe('NewName');
    });
  });

  describe('search', () => {
    it('returns all users when query is empty string', async () => {
      const users = [mockUser()];
      repo.find!.mockResolvedValue(users);
      const result = await service.search('');
      expect(result).toBe(users);
      expect(repo.find).toHaveBeenCalled();
    });

    it('queries by username/firstName/lastName case-insensitively when query provided', async () => {
      const users = [mockUser()];
      const qb = {
        where: jest.fn().mockReturnThis(),
        orWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue(users),
      };
      repo.createQueryBuilder!.mockReturnValue(qb);

      const result = await service.search('alex');
      expect(result).toBe(users);
      expect(qb.where).toHaveBeenCalled();
    });
  });
});
