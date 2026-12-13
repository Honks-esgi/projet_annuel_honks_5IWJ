import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { EventsGateway } from '../events/events.gateway';
import { PushService } from '../notifications/push.service';
import { FriendsService } from '../friends/friends.service';
import { GamesService } from '../games/games.service';
import { SessionsService } from '../sessions/sessions.service';
import { UID1, UID2, UID3 } from '../test/fixtures';
import { mockDataSource, mockRepo, MockRepo } from '../test/mock-data-source';
import { User } from '../users/user.entity';
import { HonkRecipient, HonkResponse } from './honk-recipient.entity';
import { Honk, HonkStatus } from './honk.entity';
import { HonksService } from './honks.service';

const HID = '44444444-4444-4444-8444-444444444444';

const makeHonk = (overrides: Partial<Honk> = {}): Honk => ({
  id: HID,
  creatorId: UID1,
  gameId: 570,
  message: null,
  status: HonkStatus.ACTIVE,
  expiresAt: new Date(Date.now() + 3_600_000),
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const makeRecipient = (
  userId: string,
  response = HonkResponse.PENDING,
): HonkRecipient => ({
  id: `r-${userId}`,
  honkId: HID,
  userId,
  response,
  respondedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('HonksService', () => {
  let service: HonksService;
  let honks: MockRepo;
  let recipients: MockRepo;
  let ds: ReturnType<typeof mockDataSource>;
  let sessions: { joinForHonk: jest.Mock; endForHonk: jest.Mock };
  let friends: { areAllFriends: jest.Mock };
  let games: { findById: jest.Mock };
  let events: { emit: jest.Mock; emitToMany: jest.Mock };

  beforeEach(async () => {
    honks = mockRepo();
    recipients = mockRepo();
    const users = mockRepo();
    users.findOne.mockResolvedValue({ id: UID1, username: 'player1' });
    ds = mockDataSource(
      new Map<unknown, MockRepo>([
        [Honk, honks],
        [HonkRecipient, recipients],
        [User, users],
      ]),
    );
    sessions = {
      joinForHonk: jest.fn().mockResolvedValue(undefined),
      endForHonk: jest.fn().mockResolvedValue(undefined),
    };
    friends = { areAllFriends: jest.fn().mockResolvedValue(true) };
    events = { emit: jest.fn(), emitToMany: jest.fn() };
    games = {
      findById: jest.fn().mockResolvedValue({ igdbId: 570, name: 'Test Game' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HonksService,
        { provide: getDataSourceToken(), useValue: ds },
        { provide: SessionsService, useValue: sessions },
        { provide: GamesService, useValue: games },
        { provide: FriendsService, useValue: friends },
        {
          provide: EventsGateway,
          useValue: events,
        },
        { provide: PushService, useValue: { send: jest.fn() } },
      ],
    }).compile();
    service = module.get(HonksService);
  });

  describe('create', () => {
    it('creates the honk and its recipients in one transaction', async () => {
      honks.save.mockResolvedValue(makeHonk());
      recipients.save.mockImplementation((rows: HonkRecipient[]) =>
        Promise.resolve(rows.map((r) => makeRecipient(r.userId))),
      );
      const res = await service.create(UID1, {
        gameId: 570,
        recipientIds: [UID2, UID3, UID2],
      });
      expect(ds.transaction).toHaveBeenCalledTimes(1);
      expect(friends.areAllFriends).toHaveBeenCalledWith(UID1, [UID2, UID3]);
      expect(res.recipients.map((r) => r.userId)).toEqual([UID2, UID3]);
    });

    it('applies the requested expiry', async () => {
      honks.save.mockImplementation((h: Honk) =>
        Promise.resolve({ ...h, id: HID }),
      );
      const before = Date.now();
      const res = await service.create(UID1, {
        gameId: 570,
        recipientIds: [UID2],
        expiresInMinutes: 30,
      });
      const delta = res.expiresAt.getTime() - before;
      expect(delta).toBeGreaterThanOrEqual(30 * 60_000 - 50);
      expect(delta).toBeLessThan(31 * 60_000);
    });

    it('sends nothing when the transaction fails', async () => {
      honks.save.mockRejectedValue(new Error('db down'));
      await expect(
        service.create(UID1, { gameId: 570, recipientIds: [UID2] }),
      ).rejects.toThrow('db down');
      expect(events.emitToMany).not.toHaveBeenCalled();
    });

    it('refuses recipients who are not friends', async () => {
      friends.areAllFriends.mockResolvedValue(false);
      await expect(
        service.create(UID1, { gameId: 570, recipientIds: [UID2] }),
      ).rejects.toThrow(ForbiddenException);
      expect(ds.transaction).not.toHaveBeenCalled();
    });

    it('refuses a honk addressed only to oneself', async () => {
      await expect(
        service.create(UID1, { gameId: 570, recipientIds: [UID1] }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('respond', () => {
    it('locks the honk row before reading the answers', async () => {
      honks.findOne.mockResolvedValue(makeHonk());
      recipients.findOne.mockResolvedValue(makeRecipient(UID2));
      await service.respond(UID2, HID, 'decline');
      expect(honks.findOne).toHaveBeenCalledWith({
        where: { id: HID },
        lock: { mode: 'pessimistic_write' },
      });
    });

    it('Honk back joins (or creates) the session inside the transaction', async () => {
      const honk = makeHonk();
      honks.findOne.mockResolvedValue(honk);
      recipients.findOne.mockResolvedValue(makeRecipient(UID2));
      await service.respond(UID2, HID, 'accept');
      expect(sessions.joinForHonk).toHaveBeenCalledWith(ds.em, honk, UID2);
    });

    it('No Honk does not touch the session', async () => {
      honks.findOne.mockResolvedValue(makeHonk());
      recipients.findOne.mockResolvedValue(makeRecipient(UID2));
      await service.respond(UID2, HID, 'decline');
      expect(sessions.joinForHonk).not.toHaveBeenCalled();
      expect(recipients.save).toHaveBeenCalledWith(
        expect.objectContaining({ response: HonkResponse.DECLINED }),
      );
    });

    it('404 when the honk does not exist', async () => {
      await expect(service.respond(UID2, HID, 'accept')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('403 for a user who was not invited', async () => {
      honks.findOne.mockResolvedValue(makeHonk());
      await expect(service.respond(UID3, HID, 'accept')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('refuses a second answer', async () => {
      honks.findOne.mockResolvedValue(makeHonk());
      recipients.findOne.mockResolvedValue(
        makeRecipient(UID2, HonkResponse.ACCEPTED),
      );
      await expect(service.respond(UID2, HID, 'accept')).rejects.toThrow(
        'Already responded',
      );
    });

    it.each([
      ['cancelled', { status: HonkStatus.CANCELLED }],
      ['expired', { expiresAt: new Date(Date.now() - 1000) }],
    ])('refuses to answer a %s honk', async (_label, overrides) => {
      honks.findOne.mockResolvedValue(makeHonk(overrides));
      recipients.findOne.mockResolvedValue(makeRecipient(UID2));
      await expect(service.respond(UID2, HID, 'accept')).rejects.toThrow(
        'Honk is no longer active',
      );
    });
  });

  it('lists received honks with derived EXPIRED status, without N+1', async () => {
    recipients.find
      .mockResolvedValueOnce([makeRecipient(UID2)])
      .mockResolvedValueOnce([makeRecipient(UID2), makeRecipient(UID3)]);
    honks.find.mockResolvedValue([
      makeHonk({ expiresAt: new Date(Date.now() - 1000) }),
    ]);
    const [h] = await service.listReceived(UID2);
    expect(h.status).toBe(HonkStatus.EXPIRED);
    expect(h.recipients).toHaveLength(2);
    expect(recipients.find).toHaveBeenCalledTimes(2);
  });

  describe('cancel', () => {
    it('only the creator can cancel', async () => {
      honks.findOne.mockResolvedValue(makeHonk());
      await expect(service.cancel(HID, UID2)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('cancels and ends the attached session', async () => {
      honks.findOne.mockResolvedValue(makeHonk());
      recipients.find.mockResolvedValue([makeRecipient(UID2)]);
      sessions.endForHonk.mockResolvedValue({
        sessionId: 's1',
        participantIds: [UID1, UID2],
      });
      await service.cancel(HID, UID1);
      expect(honks.update).toHaveBeenCalledWith(
        { id: HID },
        { status: HonkStatus.CANCELLED },
      );
      expect(sessions.endForHonk).toHaveBeenCalledWith(ds.em, HID);
      expect(events.emitToMany).toHaveBeenCalledWith([UID2], 'honk:cancelled', {
        honkId: HID,
      });
      expect(events.emitToMany).toHaveBeenCalledWith(
        [UID1, UID2],
        'session:ended',
        { sessionId: 's1' },
      );
    });

    it('404 when the honk does not exist', async () => {
      await expect(service.cancel(HID, UID1)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
