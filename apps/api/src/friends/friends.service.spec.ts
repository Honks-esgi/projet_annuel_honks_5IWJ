import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { makeUser, UID1, UID2, UID3 } from '../test/fixtures';
import { mockRepo, MockRepo } from '../test/mock-data-source';
import { EventsGateway } from '../events/events.gateway';
import { UsersService } from '../users/users.service';
import { Friendship, FriendshipStatus } from './friendship.entity';
import { FriendsService } from './friends.service';
import { PushService } from '../notifications/push.service';

const FID = '99999999-9999-4999-8999-999999999999';
const makeFriendship = (overrides: Partial<Friendship> = {}): Friendship => ({
  id: FID,
  requesterId: UID1,
  receiverId: UID2,
  status: FriendshipStatus.PENDING,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('FriendsService', () => {
  let service: FriendsService;
  let repo: MockRepo;
  let users: Record<string, jest.Mock>;

  beforeEach(async () => {
    repo = mockRepo();
    users = {
      findById: jest.fn().mockResolvedValue(makeUser({ id: UID2 })),
      findManyByIds: jest.fn().mockResolvedValue([]),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FriendsService,
        { provide: getRepositoryToken(Friendship), useValue: repo },
        { provide: UsersService, useValue: users },
        {
          provide: EventsGateway,
          useValue: { emit: jest.fn(), emitToMany: jest.fn() },
        },
        {
          provide: PushService,
          useValue: { send: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();
    service = module.get(FriendsService);
  });

  describe('sendRequest', () => {
    it('refuses a request to oneself', async () => {
      await expect(service.sendRequest(UID1, UID1)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('creates a PENDING friendship', async () => {
      const res = await service.sendRequest(UID1, UID2);
      expect(res).toMatchObject({
        requesterId: UID1,
        receiverId: UID2,
        status: FriendshipStatus.PENDING,
      });
    });

    it('conflicts when a pending or accepted friendship exists', async () => {
      repo.findOne.mockResolvedValue(makeFriendship());
      await expect(service.sendRequest(UID2, UID1)).rejects.toThrow(
        ConflictException,
      );
    });

    it('allows asking again after a decline, in either direction', async () => {
      repo.findOne.mockResolvedValue(
        makeFriendship({ status: FriendshipStatus.DECLINED }),
      );
      const res = await service.sendRequest(UID2, UID1);
      expect(res).toMatchObject({
        id: FID,
        requesterId: UID2,
        receiverId: UID1,
        status: FriendshipStatus.PENDING,
      });
    });

    it('refuses when the pair is blocked', async () => {
      repo.findOne.mockResolvedValue(
        makeFriendship({ status: FriendshipStatus.BLOCKED }),
      );
      await expect(service.sendRequest(UID1, UID2)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('respond', () => {
    it('lets the receiver accept', async () => {
      repo.findOne.mockResolvedValue(makeFriendship());
      const res = await service.respond(UID2, FID, 'accept');
      expect(res.status).toBe(FriendshipStatus.ACCEPTED);
    });

    it('lets the receiver decline', async () => {
      repo.findOne.mockResolvedValue(makeFriendship());
      const res = await service.respond(UID2, FID, 'decline');
      expect(res.status).toBe(FriendshipStatus.DECLINED);
    });

    it('forbids the requester from answering their own request', async () => {
      repo.findOne.mockResolvedValue(makeFriendship());
      await expect(service.respond(UID1, FID, 'accept')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('refuses to answer twice', async () => {
      repo.findOne.mockResolvedValue(
        makeFriendship({ status: FriendshipStatus.ACCEPTED }),
      );
      await expect(service.respond(UID2, FID, 'accept')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  it('listReceived joins the requester public profile', async () => {
    repo.find.mockResolvedValue([makeFriendship()]);
    users.findManyByIds.mockResolvedValue([makeUser({ id: UID1 })]);
    const [req] = await service.listReceived(UID2);
    expect(req.requester).toMatchObject({ id: UID1, username: 'alice' });
    expect(req.requester).not.toHaveProperty('email');
  });

  it('listFriends loads every friend in one query', async () => {
    repo.find.mockResolvedValue([
      makeFriendship({ status: FriendshipStatus.ACCEPTED }),
      makeFriendship({
        id: 'f2',
        requesterId: UID3,
        receiverId: UID1,
        status: FriendshipStatus.ACCEPTED,
      }),
    ]);
    users.findManyByIds.mockResolvedValue([
      makeUser({ id: UID2, username: 'bob' }),
      makeUser({ id: UID3, username: 'chloe' }),
    ]);
    const res = await service.listFriends(UID1);
    expect(users.findManyByIds).toHaveBeenCalledTimes(1);
    expect(res.map((f) => f.username)).toEqual(['bob', 'chloe']);
  });

  describe('removeFriend', () => {
    it('throws NotFound for an unknown friendship', async () => {
      await expect(service.removeFriend(UID1, FID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('forbids strangers', async () => {
      repo.findOne.mockResolvedValue(makeFriendship());
      await expect(service.removeFriend(UID3, FID)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  it('areAllFriends compares the accepted count with the list size', async () => {
    repo.count.mockResolvedValue(1);
    await expect(service.areAllFriends(UID1, [UID2, UID3])).resolves.toBe(
      false,
    );
    repo.count.mockResolvedValue(2);
    await expect(service.areAllFriends(UID1, [UID2, UID3])).resolves.toBe(true);
  });
});
