import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { User, UserRole, UserStatus } from './user.entity';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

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

describe('UsersController', () => {
  let controller: UsersController;
  let service: { findById: jest.Mock; update: jest.Mock; search: jest.Mock };

  beforeEach(async () => {
    service = {
      findById: jest.fn(),
      update: jest.fn(),
      search: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: service }],
    }).compile();
    controller = module.get(UsersController);
  });

  it('getMe returns user dto', async () => {
    service.findById.mockResolvedValue(mockUser());
    const result = await controller.getMe('uuid-1');
    expect(result.id).toBe('uuid-1');
    expect(result.email).toBe('alex@example.com');
  });

  it('getMe does not expose isActive or birthDate', async () => {
    service.findById.mockResolvedValue(mockUser());
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const result = (await controller.getMe('uuid-1')) as any;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    expect(result.isActive).toBeUndefined();
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    expect(result.birthDate).toBeUndefined();
  });

  it('updateMe delegates to service and returns dto', async () => {
    const updated = { ...mockUser(), username: 'NewName' };
    service.update.mockResolvedValue(updated);
    const result = await controller.updateMe('uuid-1', { username: 'NewName' });
    expect(result.username).toBe('NewName');
  });

  it('findOne throws NotFoundException for unknown id', async () => {
    service.findById.mockRejectedValue(new NotFoundException());
    await expect(controller.findOne('unknown')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('search returns array of dtos', async () => {
    service.search.mockResolvedValue([mockUser()]);
    const result = await controller.search('');
    expect(Array.isArray(result)).toBe(true);
    expect(result[0].id).toBe('uuid-1');
  });
});
