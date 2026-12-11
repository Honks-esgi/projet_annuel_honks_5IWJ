import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { EventsGateway } from '../events/events.gateway';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { UID1, UID2, UID3 } from '../test/fixtures';
import { mockDataSource, mockRepo, MockRepo } from '../test/mock-data-source';
import { Honk } from '../honks/honk.entity';
import { User } from '../users/user.entity';
import {
  ParticipantRole,
  SessionParticipant,
} from './session-participant.entity';
import { Session, SessionStatus } from './session.entity';
import { SessionsService } from './sessions.service';

const SID = '55555555-5555-4555-8555-555555555555';
const HID = '44444444-4444-4444-8444-444444444444';

const makeSession = (overrides: Partial<Session> = {}): Session => ({
  id: SID,
  honkId: HID,
  creatorId: UID1,
  status: SessionStatus.ACTIVE,
  startedAt: new Date(),
  endedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const makeParticipant = (
  userId: string,
  overrides: Partial<SessionParticipant> = {},
): SessionParticipant => ({
  id: `p-${userId}`,
  sessionId: SID,
  userId,
  role: userId === UID1 ? ParticipantRole.HOST : ParticipantRole.MEMBER,
  joinedAt: new Date(),
  leftAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('SessionsService', () => {
  let service: SessionsService;
  let sessions: MockRepo;
  let participants: MockRepo;
  let honks: MockRepo;
  let ds: ReturnType<typeof mockDataSource>;

  beforeEach(async () => {
    sessions = mockRepo();
    participants = mockRepo();
    honks = mockRepo();
    const users = mockRepo();
    users.find.mockResolvedValue([]);
    ds = mockDataSource(
      new Map<unknown, MockRepo>([
        [Session, sessions],
        [SessionParticipant, participants],
        [Honk, honks],
        [User, users],
      ]),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SessionsService,
        { provide: getDataSourceToken(), useValue: ds },
        {
          provide: EventsGateway,
          useValue: { emit: jest.fn(), emitToMany: jest.fn() },
        },
      ],
    }).compile();
    service = module.get(SessionsService);
  });

  describe('joinForHonk', () => {
    it('creates the session with the creator as HOST on first acceptance', async () => {
      sessions.save.mockImplementation((s: Session) =>
        Promise.resolve({ ...makeSession(), ...s, id: SID }),
      );
      await service.joinForHonk(
        ds.em as never,
        { id: HID, creatorId: UID1 },
        UID2,
      );
      expect(sessions.save).toHaveBeenCalledTimes(1);
      expect(participants.save).toHaveBeenCalledWith(
        expect.objectContaining({ userId: UID1, role: ParticipantRole.HOST }),
      );
      expect(participants.save).toHaveBeenCalledWith(
        expect.objectContaining({ userId: UID2, role: ParticipantRole.MEMBER }),
      );
    });

    it('adds the acceptor to the existing session', async () => {
      sessions.findOne.mockResolvedValue(makeSession());
      await service.joinForHonk(
        ds.em as never,
        { id: HID, creatorId: UID1 },
        UID3,
      );
      expect(sessions.save).not.toHaveBeenCalled();
      expect(participants.save).toHaveBeenCalledWith(
        expect.objectContaining({ userId: UID3 }),
      );
    });

    it('brings back a participant who had left', async () => {
      sessions.findOne.mockResolvedValue(makeSession());
      participants.findOne.mockResolvedValue(
        makeParticipant(UID3, { leftAt: new Date() }),
      );
      await service.joinForHonk(
        ds.em as never,
        { id: HID, creatorId: UID1 },
        UID3,
      );
      expect(participants.save).toHaveBeenCalledWith(
        expect.objectContaining({ userId: UID3, leftAt: null }),
      );
    });

    it('refuses to join an ended session', async () => {
      sessions.findOne.mockResolvedValue(
        makeSession({ status: SessionStatus.ENDED }),
      );
      await expect(
        service.joinForHonk(ds.em as never, { id: HID, creatorId: UID1 }, UID3),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('leave', () => {
    it('the host leaving ends the session for everybody', async () => {
      sessions.findOne.mockResolvedValue(makeSession());
      participants.find.mockResolvedValueOnce([
        makeParticipant(UID1),
        makeParticipant(UID2),
      ]);
      await service.leave(SID, UID1);
      expect(sessions.update).toHaveBeenCalledWith(
        { id: SID },
        expect.objectContaining({ status: SessionStatus.ENDED }),
      );
      expect(participants.update).toHaveBeenCalled();
    });

    it('a member leaving only sets their own leftAt', async () => {
      sessions.findOne.mockResolvedValue(makeSession());
      participants.find.mockResolvedValueOnce([
        makeParticipant(UID1),
        makeParticipant(UID2),
      ]);
      await service.leave(SID, UID2);
      expect(participants.save).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: UID2,
          leftAt: expect.any(Date) as unknown,
        }),
      );
      expect(sessions.update).not.toHaveBeenCalled();
    });

    it('forbids non participants', async () => {
      sessions.findOne.mockResolvedValue(makeSession());
      participants.find.mockResolvedValueOnce([makeParticipant(UID1)]);
      await expect(service.leave(SID, UID3)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('refuses an ended session', async () => {
      sessions.findOne.mockResolvedValue(
        makeSession({ status: SessionStatus.ENDED }),
      );
      await expect(service.leave(SID, UID2)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  it('only the host can disband', async () => {
    sessions.findOne.mockResolvedValue(makeSession());
    await expect(service.disband(SID, UID2)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('listActive only returns present participants', async () => {
    participants.find
      .mockResolvedValueOnce([makeParticipant(UID2)])
      .mockResolvedValueOnce([makeParticipant(UID1), makeParticipant(UID2)]);
    sessions.find.mockResolvedValue([makeSession()]);
    const [s] = await service.listActive(UID2);
    expect(s.participants.map((p) => p.userId)).toEqual([UID1, UID2]);
    expect(participants.find.mock.calls[1][0]).toMatchObject({
      where: { leftAt: expect.anything() as unknown },
    });
  });
});
