import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, IsNull } from 'typeorm';
import { SessionDto, SessionParticipantDto } from './dto/session.dto';
import {
  ParticipantRole,
  SessionParticipant,
} from './session-participant.entity';
import { Session, SessionStatus } from './session.entity';
import { Honk } from '../honks/honk.entity';

@Injectable()
export class SessionsService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // runs inside honk transaction
  async joinForHonk(
    em: EntityManager,
    honk: { id: string; creatorId: string },
    userId: string,
  ): Promise<void> {
    const sessions = em.getRepository(Session);
    let session = await sessions.findOne({ where: { honkId: honk.id } });
    if (!session) {
      session = await sessions.save(
        sessions.create({
          honkId: honk.id,
          creatorId: honk.creatorId,
          status: SessionStatus.ACTIVE,
          startedAt: new Date(),
        }),
      );
      await this.upsertParticipant(
        em,
        session.id,
        honk.creatorId,
        ParticipantRole.HOST,
      );
    }
    if (session.status !== SessionStatus.ACTIVE) {
      throw new BadRequestException('Session is already ended');
    }
    await this.upsertParticipant(
      em,
      session.id,
      userId,
      ParticipantRole.MEMBER,
    );
  }

  async endForHonk(em: EntityManager, honkId: string): Promise<void> {
    const session = await em
      .getRepository(Session)
      .findOne({ where: { honkId, status: SessionStatus.ACTIVE } });
    if (session) await this.end(em, session);
  }

  async leave(sessionId: string, userId: string): Promise<void> {
    await this.dataSource.transaction(async (em) => {
      const session = await this.findActiveForUpdate(em, sessionId);
      if (session.creatorId === userId) {
        await this.end(em, session);
        return;
      }
      const participants = em.getRepository(SessionParticipant);
      const mine = await participants.findOne({
        where: { sessionId, userId, leftAt: IsNull() },
      });
      if (!mine) throw new ForbiddenException('Not a participant');
      mine.leftAt = new Date();
      await participants.save(mine);
    });
  }

  async disband(sessionId: string, userId: string): Promise<void> {
    await this.dataSource.transaction(async (em) => {
      const session = await this.findActiveForUpdate(em, sessionId);
      if (session.creatorId !== userId) {
        throw new ForbiddenException('Only host can disband');
      }
      await this.end(em, session);
    });
  }

  async listActive(userId: string): Promise<SessionDto[]> {
    const participants = this.dataSource.getRepository(SessionParticipant);
    const mine = await participants.find({
      where: { userId, leftAt: IsNull() },
    });
    if (!mine.length) return [];
    const sessions = await this.dataSource.getRepository(Session).find({
      where: {
        id: In(mine.map((p) => p.sessionId)),
        status: SessionStatus.ACTIVE,
      },
      order: { startedAt: 'DESC' },
    });
    if (!sessions.length) return [];
    const present = await participants.find({
      where: { sessionId: In(sessions.map((s) => s.id)), leftAt: IsNull() },
      order: { joinedAt: 'ASC' },
    });
    const honks = await this.dataSource.getRepository(Honk).find({
      where: { id: In(sessions.map((s) => s.honkId)) },
    });
    const honkMap = new Map(honks.map((h) => [h.id, h]));
    return sessions.map((s) =>
      this.toDto(
        s,
        present.filter((p) => p.sessionId === s.id),
        honkMap.get(s.honkId)?.gameId ?? 0,
      ),
    );
  }

  private async findActiveForUpdate(
    em: EntityManager,
    sessionId: string,
  ): Promise<Session> {
    const session = await em.getRepository(Session).findOne({
      where: { id: sessionId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!session) throw new NotFoundException(`Session ${sessionId} not found`);
    if (session.status !== SessionStatus.ACTIVE) {
      throw new BadRequestException('Session is already ended');
    }
    return session;
  }

  private async end(em: EntityManager, session: Session): Promise<void> {
    const now = new Date();
    await em
      .getRepository(SessionParticipant)
      .update({ sessionId: session.id, leftAt: IsNull() }, { leftAt: now });
    await em
      .getRepository(Session)
      .update(
        { id: session.id },
        { status: SessionStatus.ENDED, endedAt: now },
      );
  }

  private async upsertParticipant(
    em: EntityManager,
    sessionId: string,
    userId: string,
    role: ParticipantRole,
  ): Promise<void> {
    const repo = em.getRepository(SessionParticipant);
    const existing = await repo.findOne({ where: { sessionId, userId } });
    if (!existing) {
      await repo.save(repo.create({ sessionId, userId, role }));
      return;
    }
    if (existing.leftAt) {
      existing.leftAt = null;
      existing.joinedAt = new Date();
      await repo.save(existing);
    }
  }

  private toDto(
    session: Session,
    participants: SessionParticipant[],
    gameId = 0,
  ): SessionDto {
    return {
      id: session.id,
      honkId: session.honkId,
      gameId,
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
