import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { SessionDto, SessionParticipantDto } from './dto/session.dto';
import {
  ParticipantRole,
  SessionParticipant,
} from './session-participant.entity';
import { Session, SessionStatus } from './session.entity';

@Injectable()
export class SessionsService {
  constructor(
    @InjectRepository(Session)
    private readonly sessionRepo: Repository<Session>,
    @InjectRepository(SessionParticipant)
    private readonly participantRepo: Repository<SessionParticipant>,
  ) {}

  async createForHonk(
    honkId: string,
    creatorId: string,
    firstAcceptorId: string,
  ): Promise<SessionDto> {
    const session = await this.sessionRepo.save({
      honkId,
      creatorId,
      status: SessionStatus.ACTIVE,
      startedAt: new Date(),
    } as Session);
    await this.participantRepo.save({
      sessionId: session.id,
      userId: creatorId,
      role: ParticipantRole.HOST,
    } as SessionParticipant);
    await this.participantRepo.save({
      sessionId: session.id,
      userId: firstAcceptorId,
      role: ParticipantRole.MEMBER,
    } as SessionParticipant);
    const participants = await this.participantRepo.find({
      where: { sessionId: session.id },
    });
    return this.toDto(session, participants);
  }

  async addParticipant(sessionId: string, userId: string): Promise<void> {
    const session = await this.sessionRepo
      .findOneOrFail({ where: { id: sessionId } })
      .catch(() => {
        throw new NotFoundException(`Session ${sessionId} not found`);
      });
    const existing = await this.participantRepo.findOne({
      where: { sessionId: session.id, userId },
    });
    if (existing) return;
    await this.participantRepo.save({
      sessionId,
      userId,
      role: ParticipantRole.MEMBER,
    } as SessionParticipant);
  }

  async leave(sessionId: string, userId: string): Promise<void> {
    const session = await this.sessionRepo
      .findOneOrFail({ where: { id: sessionId } })
      .catch(() => {
        throw new NotFoundException(`Session ${sessionId} not found`);
      });
    if (session.status !== SessionStatus.ACTIVE)
      throw new BadRequestException('Session is already ended');
    const participants = await this.participantRepo.find({
      where: { sessionId },
    });
    if (session.creatorId === userId) {
      const now = new Date();
      for (const p of participants) {
        await this.participantRepo.save({ ...p, leftAt: now });
      }
      await this.sessionRepo.save({
        ...session,
        status: SessionStatus.ENDED,
        endedAt: now,
      });
    } else {
      const mine = participants.find((p) => p.userId === userId);
      if (!mine) throw new ForbiddenException('Not a participant');
      await this.participantRepo.save({ ...mine, leftAt: new Date() });
    }
  }

  async disband(sessionId: string, userId: string): Promise<void> {
    const session = await this.sessionRepo
      .findOneOrFail({ where: { id: sessionId } })
      .catch(() => {
        throw new NotFoundException(`Session ${sessionId} not found`);
      });
    if (session.creatorId !== userId)
      throw new ForbiddenException('Only host can disband');
    await this.leave(sessionId, userId);
  }

  async listActive(userId: string): Promise<SessionDto[]> {
    const myRows = await this.participantRepo.find({
      where: { userId, leftAt: IsNull() },
    });
    const sessionIds = myRows.map((r) => r.sessionId);
    if (!sessionIds.length) return [];
    const sessions = await this.sessionRepo.find({
      where: sessionIds.map((id) => ({ id, status: SessionStatus.ACTIVE })),
    });
    return Promise.all(
      sessions.map(async (s) => {
        const participants = await this.participantRepo.find({
          where: { sessionId: s.id },
        });
        return this.toDto(s, participants);
      }),
    );
  }

  private toDto(
    session: Session,
    participants: SessionParticipant[],
  ): SessionDto {
    return {
      id: session.id,
      honkId: session.honkId,
      creatorId: session.creatorId,
      status: session.status,
      startedAt: session.startedAt,
      participants: participants.map((p): SessionParticipantDto => ({
        userId: p.userId,
        role: p.role,
        joinedAt: p.joinedAt,
      })),
    };
  }
}
