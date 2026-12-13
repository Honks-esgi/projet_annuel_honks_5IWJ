import { IsNull } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { EventsGateway } from '../events/events.gateway';
import { Game } from '../games/game.entity';
import { HonkRecipient, HonkResponse } from '../honks/honk-recipient.entity';
import { Honk, HonkStatus } from '../honks/honk.entity';
import { Platform } from '../platforms/platform.entity';
import { SessionParticipant } from '../sessions/session-participant.entity';
import { Session, SessionStatus } from '../sessions/session.entity';
import { SessionsService } from '../sessions/sessions.service';
import { UID1, UID2, UID3 } from '../test/fixtures';
import { mockDataSource, mockRepo, MockRepo } from '../test/mock-data-source';
import { User } from '../users/user.entity';
import { AdminService } from './admin.service';

const HID = '44444444-4444-4444-8444-444444444444';
const SID = '55555555-5555-4555-8555-555555555555';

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

const makeRecipient = (userId: string): HonkRecipient => ({
  id: `r-${userId}`,
  honkId: HID,
  userId,
  response: HonkResponse.ACCEPTED,
  respondedAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('AdminService', () => {
  let service: AdminService;
  let honks: MockRepo;
  let recipients: MockRepo;
  let sessionsRepo: MockRepo;
  let participantsRepo: MockRepo;
  let ds: ReturnType<typeof mockDataSource>;
  let sessionsService: { endForHonk: jest.Mock };
  let events: { emitToMany: jest.Mock };

  beforeEach(async () => {
    honks = mockRepo();
    recipients = mockRepo();
    sessionsRepo = mockRepo();
    participantsRepo = mockRepo();
    ds = mockDataSource(
      new Map<unknown, MockRepo>([
        [Honk, honks],
        [HonkRecipient, recipients],
      ]),
    );
    sessionsService = { endForHonk: jest.fn().mockResolvedValue(null) };
    events = { emitToMany: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: getDataSourceToken(), useValue: ds },
        { provide: getRepositoryToken(User), useValue: mockRepo() },
        { provide: getRepositoryToken(Game), useValue: mockRepo() },
        { provide: getRepositoryToken(Platform), useValue: mockRepo() },
        { provide: getRepositoryToken(Session), useValue: sessionsRepo },
        {
          provide: getRepositoryToken(SessionParticipant),
          useValue: participantsRepo,
        },
        { provide: getRepositoryToken(Honk), useValue: honks },
        { provide: getRepositoryToken(HonkRecipient), useValue: recipients },
        { provide: SessionsService, useValue: sessionsService },
        { provide: EventsGateway, useValue: events },
      ],
    }).compile();

    service = module.get(AdminService);
  });

  describe('cancelHonk', () => {
    it('throws NotFoundException when honk does not exist', async () => {
      honks.findOne.mockResolvedValue(null);
      await expect(service.cancelHonk(HID)).rejects.toThrow(NotFoundException);
    });

    it('cancels the honk, closes its active session, and notifies players', async () => {
      honks.findOne.mockResolvedValue(makeHonk());
      recipients.find.mockResolvedValue([
        makeRecipient(UID2),
        makeRecipient(UID3),
      ]);
      sessionsService.endForHonk.mockResolvedValue({
        sessionId: SID,
        participantIds: [UID1, UID2],
      });

      await service.cancelHonk(HID);

      expect(honks.update).toHaveBeenCalledWith(
        { id: HID },
        { status: HonkStatus.CANCELLED },
      );
      expect(sessionsService.endForHonk).toHaveBeenCalledWith(ds.em, HID);
      expect(events.emitToMany).toHaveBeenCalledWith(
        [UID1, UID2, UID3],
        'honk:cancelled',
        { honkId: HID },
      );
      expect(events.emitToMany).toHaveBeenCalledWith(
        [UID1, UID2],
        'session:ended',
        { sessionId: SID },
      );
    });

    it('still ends any active session if honk was already cancelled', async () => {
      honks.findOne.mockResolvedValue(
        makeHonk({ status: HonkStatus.CANCELLED }),
      );
      sessionsService.endForHonk.mockResolvedValue({
        sessionId: SID,
        participantIds: [UID1, UID2],
      });

      await service.cancelHonk(HID);

      expect(honks.update).not.toHaveBeenCalled();
      expect(sessionsService.endForHonk).toHaveBeenCalledWith(ds.em, HID);
      expect(events.emitToMany).toHaveBeenCalledTimes(1);
      expect(events.emitToMany).toHaveBeenCalledWith(
        [UID1, UID2],
        'session:ended',
        { sessionId: SID },
      );
    });
  });

  describe('disbandSession', () => {
    it('marks present participants as left, ends session, and emits session:ended', async () => {
      sessionsRepo.findOne.mockResolvedValue({
        id: SID,
        honkId: HID,
        creatorId: UID1,
        status: SessionStatus.ACTIVE,
        startedAt: new Date(),
        endedAt: null,
      });
      participantsRepo.find.mockResolvedValue([
        { userId: UID1 },
        { userId: UID2 },
      ]);

      await service.disbandSession(SID);

      expect(participantsRepo.update).toHaveBeenCalledTimes(1);
      const [whereArg, setArg] = participantsRepo.update.mock.calls[0] as [
        { sessionId: string; leftAt: unknown },
        { leftAt: Date },
      ];
      expect(whereArg).toEqual({ sessionId: SID, leftAt: IsNull() });
      expect(setArg.leftAt).toBeInstanceOf(Date);
      expect(sessionsRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: SID, status: SessionStatus.ENDED }),
      );
      expect(events.emitToMany).toHaveBeenCalledWith(
        [UID1, UID2],
        'session:ended',
        { sessionId: SID },
      );
    });
  });
});
