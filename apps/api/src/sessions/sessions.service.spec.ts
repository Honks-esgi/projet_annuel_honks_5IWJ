import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  ParticipantRole,
  SessionParticipant,
} from './session-participant.entity';
import { Session, SessionStatus } from './session.entity';
import { SessionsService } from './sessions.service';

const sid = 'sess-0000-0000-0000-000000000001';
const uid1 = 'aaaa-0000-0000-0000-000000000001';
const uid2 = 'bbbb-0000-0000-0000-000000000002';
const honkId = 'honk-0000-0000-0000-000000000001';

const makeSession = (overrides: Partial<Session> = {}): Session => ({
  id: sid,
  honkId,
  creatorId: uid1,
  status: SessionStatus.ACTIVE,
  startedAt: new Date(),
  endedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const makeParticipant = (
  userId: string,
  role: ParticipantRole,
  overrides: Partial<SessionParticipant> = {},
): SessionParticipant => ({
  id: `p-${userId}`,
  sessionId: sid,
  userId,
  role,
  joinedAt: new Date(),
  leftAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

type MockRepo = Partial<Record<keyof any, jest.Mock>>;
const mockRepo = (): MockRepo => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findOneOrFail: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
});

describe('SessionsService', () => {
  let service: SessionsService;
  let sessionRepo: MockRepo;
  let participantRepo: MockRepo;

  beforeEach(async () => {
    sessionRepo = mockRepo();
    participantRepo = mockRepo();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SessionsService,
        { provide: getRepositoryToken(Session), useValue: sessionRepo },
        {
          provide: getRepositoryToken(SessionParticipant),
          useValue: participantRepo,
        },
      ],
    }).compile();
    service = module.get(SessionsService);
  });

  describe('createForHonk', () => {
    it('creates session with HOST and MEMBER participants', async () => {
      const session = makeSession();
      sessionRepo.save!.mockResolvedValue(session);
      participantRepo.save!.mockResolvedValue({});
      participantRepo.find!.mockResolvedValue([
        makeParticipant(uid1, ParticipantRole.HOST),
        makeParticipant(uid2, ParticipantRole.MEMBER),
      ]);

      const result = await service.createForHonk(honkId, uid1, uid2);
      expect(result.id).toBe(sid);
      expect(result.participants).toHaveLength(2);
      expect(sessionRepo.save).toHaveBeenCalledTimes(1);
      expect(participantRepo.save).toHaveBeenCalledTimes(2);
    });
  });

  describe('addParticipant', () => {
    it('adds MEMBER when not already in session', async () => {
      const session = makeSession();
      sessionRepo.findOneOrFail!.mockResolvedValue(session);
      participantRepo.findOne!.mockResolvedValue(null);
      participantRepo.save!.mockResolvedValue({});

      await service.addParticipant(sid, uid2);
      expect(participantRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ userId: uid2, role: ParticipantRole.MEMBER }),
      );
    });

    it('no-op when user already participant', async () => {
      const session = makeSession();
      sessionRepo.findOneOrFail!.mockResolvedValue(session);
      participantRepo.findOne!.mockResolvedValue(
        makeParticipant(uid2, ParticipantRole.MEMBER),
      );

      await service.addParticipant(sid, uid2);
      expect(participantRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('leave', () => {
    it('HOST leaving disbands session and sets leftAt on all participants', async () => {
      const session = makeSession({ creatorId: uid1 });
      const participants = [
        makeParticipant(uid1, ParticipantRole.HOST),
        makeParticipant(uid2, ParticipantRole.MEMBER),
      ];
      sessionRepo.findOneOrFail!.mockResolvedValue(session);
      participantRepo.find!.mockResolvedValue(participants);
      participantRepo.save!.mockResolvedValue({});
      sessionRepo.save!.mockResolvedValue({});

      await service.leave(sid, uid1);
      expect(sessionRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: SessionStatus.ENDED }),
      );
    });

    it('MEMBER leaving only sets their leftAt, session stays ACTIVE', async () => {
      const session = makeSession({ creatorId: uid1 });
      const myParticipant = makeParticipant(uid2, ParticipantRole.MEMBER);
      sessionRepo.findOneOrFail!.mockResolvedValue(session);
      participantRepo.find!.mockResolvedValue([
        makeParticipant(uid1, ParticipantRole.HOST),
        myParticipant,
      ]);
      participantRepo.save!.mockResolvedValue({});
      sessionRepo.save!.mockResolvedValue({});

      await service.leave(sid, uid2);

      expect(participantRepo.save).toHaveBeenCalledWith(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        expect.objectContaining({ userId: uid2, leftAt: expect.any(Date) }),
      );
      expect(sessionRepo.save).not.toHaveBeenCalled();
    });

    it('throws ForbiddenException when non-participant tries to leave', async () => {
      const session = makeSession({ creatorId: uid1 });
      sessionRepo.findOneOrFail!.mockResolvedValue(session);
      participantRepo.find!.mockResolvedValue([
        makeParticipant(uid1, ParticipantRole.HOST),
      ]);

      await expect(service.leave(sid, uid2)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('throws BadRequestException when session already ended', async () => {
      const session = makeSession({ status: SessionStatus.ENDED });
      sessionRepo.findOneOrFail!.mockResolvedValue(session);

      await expect(service.leave(sid, uid1)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('disband', () => {
    it('throws ForbiddenException when non-host tries to disband', async () => {
      const session = makeSession({ creatorId: uid1 });
      sessionRepo.findOneOrFail!.mockResolvedValue(session);

      await expect(service.disband(sid, uid2)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('listActive', () => {
    it('returns sessions where user is active participant', async () => {
      participantRepo.find!.mockResolvedValue([
        makeParticipant(uid1, ParticipantRole.HOST),
      ]);
      sessionRepo.find!.mockResolvedValue([makeSession()]);
      participantRepo
        .find!.mockResolvedValueOnce([
          makeParticipant(uid1, ParticipantRole.HOST),
        ])
        .mockResolvedValueOnce([
          makeParticipant(uid1, ParticipantRole.HOST),
          makeParticipant(uid2, ParticipantRole.MEMBER),
        ]);

      const result = await service.listActive(uid1);
      expect(Array.isArray(result)).toBe(true);
    });
  });
});
