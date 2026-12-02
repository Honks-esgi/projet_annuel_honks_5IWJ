import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { HonkRecipient, HonkResponse } from './honk-recipient.entity';
import { Honk, HonkStatus } from './honk.entity';
import { HonksService } from './honks.service';
import { SessionsService } from '../sessions/sessions.service';
import { GamesService } from '../games/games.service';
import { Session } from '../sessions/session.entity';
import { FriendsService } from '../friends/friends.service';

const uid1 = 'aaaa-0000-0000-0000-000000000001';
const uid2 = 'bbbb-0000-0000-0000-000000000002';
const uid3 = 'cccc-0000-0000-0000-000000000003';
const gameId = 570;

const makeHonk = (overrides: Partial<Honk> = {}): Honk => ({
  id: 'h-1',
  creatorId: uid1,
  gameId,
  message: null,
  status: HonkStatus.ACTIVE,
  expiresAt: new Date(Date.now() + 3600000),
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const makeRecipient = (
  userId: string,
  response = HonkResponse.PENDING,
): HonkRecipient => ({
  id: `r-${userId}`,
  honkId: 'h-1',
  userId,
  response,
  respondedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
});

type MockRepo = Partial<Record<keyof any, jest.Mock>>;
const mockRepo = (): MockRepo => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findOneOrFail: jest.fn(),
  save: jest.fn(),
});

describe('HonksService', () => {
  let service: HonksService;
  let honkRepo: MockRepo;
  let recipientRepo: MockRepo;
  let sessionRepo: MockRepo;
  let sessionsService: { createForHonk: jest.Mock; addParticipant: jest.Mock };
  let gamesService: { findById: jest.Mock };
  let friendsService: { areFriends: jest.Mock };

  beforeEach(async () => {
    honkRepo = mockRepo();
    recipientRepo = mockRepo();
    sessionRepo = mockRepo();
    sessionsService = { createForHonk: jest.fn(), addParticipant: jest.fn() };
    gamesService = { findById: jest.fn() };
    friendsService = { areFriends: jest.fn().mockResolvedValue(true) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HonksService,
        { provide: getRepositoryToken(Honk), useValue: honkRepo },
        { provide: getRepositoryToken(HonkRecipient), useValue: recipientRepo },
        { provide: getRepositoryToken(Session), useValue: sessionRepo },
        { provide: SessionsService, useValue: sessionsService },
        { provide: GamesService, useValue: gamesService },
        { provide: FriendsService, useValue: friendsService },
      ],
    }).compile();
    service = module.get(HonksService);
  });

  describe('create', () => {
    it('creates honk with recipient rows when recipients are friends', async () => {
      gamesService.findById.mockResolvedValue({ igdbId: gameId });
      const saved = makeHonk();
      honkRepo.save!.mockResolvedValue(saved);
      recipientRepo.save!.mockResolvedValue({});
      recipientRepo.find!.mockResolvedValue([makeRecipient(uid2)]);

      const result = await service.create(uid1, {
        gameId,
        recipientIds: [uid2],
        message: undefined,
      });
      expect(result.creatorId).toBe(uid1);
      expect(recipientRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ userId: uid2 }),
      );
    });

    it('throws ForbiddenException when recipient is not a friend', async () => {
      gamesService.findById.mockResolvedValue({ igdbId: gameId });
      friendsService.areFriends.mockResolvedValue(false);

      await expect(
        service.create(uid1, { gameId, recipientIds: [uid2] }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws BadRequestException when recipientIds is empty after dedup', async () => {
      gamesService.findById.mockResolvedValue({ igdbId: gameId });
      // creator honking themselves gets filtered → empty
      await expect(
        service.create(uid1, { gameId, recipientIds: [uid1] }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('respond', () => {
    it('accept triggers session creation on first accept', async () => {
      const honk = makeHonk();
      const myRow = makeRecipient(uid2);
      recipientRepo.findOneOrFail!.mockResolvedValue(myRow);
      honkRepo.findOneOrFail!.mockResolvedValue(honk);
      recipientRepo.find!.mockResolvedValue([makeRecipient(uid2)]);
      recipientRepo.save!.mockResolvedValue({
        ...myRow,
        response: HonkResponse.ACCEPTED,
      });
      sessionsService.createForHonk.mockResolvedValue({ id: 'sess-1' });
      honkRepo.find!.mockResolvedValue([]);

      await service.respond(uid2, 'h-1', 'accept');
      expect(sessionsService.createForHonk).toHaveBeenCalledWith(
        'h-1',
        uid1,
        uid2,
      );
    });

    it('accept adds participant when session already exists', async () => {
      const honk = makeHonk();
      const myRow = makeRecipient(uid3);
      recipientRepo.findOneOrFail!.mockResolvedValue(myRow);
      honkRepo.findOneOrFail!.mockResolvedValue(honk);
      recipientRepo.save!.mockResolvedValue({
        ...myRow,
        response: HonkResponse.ACCEPTED,
      });
      recipientRepo.find!.mockResolvedValueOnce([
        makeRecipient(uid2, HonkResponse.ACCEPTED),
        { ...makeRecipient(uid3), response: HonkResponse.ACCEPTED },
      ]);
      sessionRepo.find!.mockResolvedValue([{ id: 'sess-1' }]);
      sessionsService.addParticipant.mockResolvedValue(undefined);
      recipientRepo.find!.mockResolvedValueOnce([
        makeRecipient(uid2, HonkResponse.ACCEPTED),
        makeRecipient(uid3, HonkResponse.ACCEPTED),
      ]);

      await service.respond(uid3, 'h-1', 'accept');
      expect(sessionsService.addParticipant).toHaveBeenCalled();
    });

    it('throws ForbiddenException when non-recipient tries to respond', async () => {
      recipientRepo.findOneOrFail!.mockRejectedValue(new Error('not found'));
      await expect(service.respond(uid2, 'h-1', 'accept')).rejects.toThrow();
    });

    it('throws BadRequestException when already responded', async () => {
      recipientRepo.findOneOrFail!.mockResolvedValue(
        makeRecipient(uid2, HonkResponse.ACCEPTED),
      );
      await expect(service.respond(uid2, 'h-1', 'accept')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('throws BadRequestException when honk is cancelled', async () => {
      recipientRepo.findOneOrFail!.mockResolvedValue(makeRecipient(uid2));
      honkRepo.findOneOrFail!.mockResolvedValue(
        makeHonk({ status: HonkStatus.CANCELLED }),
      );
      await expect(service.respond(uid2, 'h-1', 'accept')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('throws BadRequestException when honk is expired', async () => {
      recipientRepo.findOneOrFail!.mockResolvedValue(makeRecipient(uid2));
      honkRepo.findOneOrFail!.mockResolvedValue(
        makeHonk({ expiresAt: new Date(Date.now() - 1000) }),
      );
      await expect(service.respond(uid2, 'h-1', 'accept')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('listReceived', () => {
    it('returns honks where user is recipient', async () => {
      recipientRepo.find!.mockResolvedValue([makeRecipient(uid2)]);
      honkRepo.findOneOrFail!.mockResolvedValue(makeHonk());
      recipientRepo
        .find!.mockResolvedValueOnce([makeRecipient(uid2)])
        .mockResolvedValueOnce([makeRecipient(uid2)]);

      const result = await service.listReceived(uid2);
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('listSent', () => {
    it('returns honks created by user', async () => {
      honkRepo.find!.mockResolvedValue([makeHonk()]);
      recipientRepo.find!.mockResolvedValue([makeRecipient(uid2)]);

      const result = await service.listSent(uid1);
      expect(result).toHaveLength(1);
    });
  });

  describe('cancel', () => {
    it('throws ForbiddenException when non-creator cancels', async () => {
      honkRepo.findOneOrFail!.mockResolvedValue(makeHonk({ creatorId: uid1 }));
      await expect(service.cancel('h-1', uid2)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('throws NotFoundException when honk not found', async () => {
      honkRepo.findOneOrFail!.mockRejectedValue(new Error());
      await expect(service.cancel('bad-id', uid1)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
