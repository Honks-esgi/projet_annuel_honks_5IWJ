import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Friendship, FriendshipStatus } from './friendship.entity';
import { FriendsService } from './friends.service';
import { UsersService } from '../users/users.service';
import { User, UserStatus, UserRole } from '../users/user.entity';

const uid1 = 'aaaaaaaa-0000-0000-0000-000000000001';
const uid2 = 'bbbbbbbb-0000-0000-0000-000000000002';
const uid3 = 'cccccccc-0000-0000-0000-000000000003';

const makeFriendship = (overrides: Partial<Friendship> = {}): Friendship => ({
  id: 'fr-id-1',
  requesterId: uid1,
  receiverId: uid2,
  status: FriendshipStatus.PENDING,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const makeUser = (id: string): User => ({
  id,
  username: 'u',
  firstName: 'F',
  lastName: 'L',
  avatarUrl: null,
  status: UserStatus.ONLINE,
  role: UserRole.USER,
  email: 'e@e.com',
  isActive: true,
  birthDate: null,
  lastLoginAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
});

type MockRepo = Partial<Record<keyof any, jest.Mock>>;

const mockRepo = (): MockRepo => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findOneOrFail: jest.fn(),
  save: jest.fn(),
  delete: jest.fn(),
  createQueryBuilder: jest.fn(),
});

describe('FriendsService', () => {
  let service: FriendsService;
  let repo: MockRepo;
  let usersService: { findById: jest.Mock };

  beforeEach(async () => {
    repo = mockRepo();
    usersService = { findById: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FriendsService,
        { provide: getRepositoryToken(Friendship), useValue: repo },
        { provide: UsersService, useValue: usersService },
      ],
    }).compile();
    service = module.get(FriendsService);
  });

  describe('sendRequest', () => {
    it('creates PENDING friendship when no existing row', async () => {
      usersService.findById.mockResolvedValue(makeUser(uid2));
      repo.findOne!.mockResolvedValue(null);
      const saved = makeFriendship();
      repo.save!.mockResolvedValue(saved);

      const result = await service.sendRequest(uid1, uid2);
      expect(result.status).toBe(FriendshipStatus.PENDING);
      expect(result.requesterId).toBe(uid1);
    });

    it('throws ConflictException when friendship already exists', async () => {
      usersService.findById.mockResolvedValue(makeUser(uid2));
      repo.findOne!.mockResolvedValue(makeFriendship());

      await expect(service.sendRequest(uid1, uid2)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('respond', () => {
    it('accepts friendship when called by receiver', async () => {
      const f = makeFriendship({
        status: FriendshipStatus.PENDING,
        receiverId: uid2,
      });
      repo.findOneOrFail!.mockResolvedValue(f);
      repo.save!.mockImplementation((x) => Promise.resolve({ ...x }));
      repo
        .findOneOrFail!.mockResolvedValueOnce(f)
        .mockResolvedValueOnce({ ...f, status: FriendshipStatus.ACCEPTED });

      const result = await service.respond(uid2, 'fr-id-1', 'accept');
      expect(result.status).toBe(FriendshipStatus.ACCEPTED);
    });

    it('declines friendship when called by receiver', async () => {
      const f = makeFriendship({
        status: FriendshipStatus.PENDING,
        receiverId: uid2,
      });
      repo
        .findOneOrFail!.mockResolvedValueOnce(f)
        .mockResolvedValueOnce({ ...f, status: FriendshipStatus.DECLINED });
      repo.save!.mockResolvedValue({ ...f, status: FriendshipStatus.DECLINED });

      const result = await service.respond(uid2, 'fr-id-1', 'decline');
      expect(result.status).toBe(FriendshipStatus.DECLINED);
    });

    it('throws ForbiddenException when requester tries to respond', async () => {
      const f = makeFriendship({ receiverId: uid2 });
      repo.findOneOrFail!.mockResolvedValue(f);

      await expect(service.respond(uid1, 'fr-id-1', 'accept')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('throws BadRequestException when status is not PENDING', async () => {
      const f = makeFriendship({
        status: FriendshipStatus.ACCEPTED,
        receiverId: uid2,
      });
      repo.findOneOrFail!.mockResolvedValue(f);

      await expect(service.respond(uid2, 'fr-id-1', 'accept')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('listFriends', () => {
    it('returns accepted friends from both directions', async () => {
      const f1 = makeFriendship({
        requesterId: uid1,
        receiverId: uid2,
        status: FriendshipStatus.ACCEPTED,
      });
      const f2 = makeFriendship({
        id: 'fr-id-2',
        requesterId: uid3,
        receiverId: uid1,
        status: FriendshipStatus.ACCEPTED,
      });
      repo.find!.mockResolvedValue([f1, f2]);
      usersService.findById
        .mockResolvedValueOnce(makeUser(uid2))
        .mockResolvedValueOnce(makeUser(uid3));

      const result = await service.listFriends(uid1);
      expect(result).toHaveLength(2);
    });
  });

  describe('removeFriend', () => {
    it('throws NotFoundException for unknown friendship id', async () => {
      repo.findOneOrFail!.mockRejectedValue(new Error('not found'));
      await expect(service.removeFriend(uid1, 'bad-id')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws ForbiddenException when trying to remove a BLOCKED friendship', async () => {
      repo.findOneOrFail!.mockResolvedValue(
        makeFriendship({
          status: FriendshipStatus.BLOCKED,
          requesterId: uid1,
          receiverId: uid2,
        }),
      );
      await expect(service.removeFriend(uid2, 'fr-id-1')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });
});
