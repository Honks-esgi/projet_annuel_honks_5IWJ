import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, IsNull } from 'typeorm';
import { EventsGateway } from '../events/events.gateway';
import { SessionDto, SessionParticipantDto } from './dto/session.dto';
import {
  ParticipantRole,
  SessionParticipant,
} from './session-participant.entity';
import { Session, SessionStatus } from './session.entity';
import { Honk } from '../honks/honk.entity';
import { User } from '../users/user.entity';

// who to notify once the transaction is committed
export type SessionChange = { sessionId: string; participantIds: string[] };

@Injectable()
export class SessionsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly events: EventsGateway,
  ) {}

  // runs inside honk transaction
  async joinForHonk(
    em: EntityManager,
    honk: { id: string; creatorId: string },
    userId: string,
  ): Promise<SessionChange> {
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
    return {
      sessionId: session.id,
      participantIds: await this.presentIds(em, session.id),
    };
  }

  // runs inside honk transaction
  async endForHonk(
    em: EntityManager,
    honkId: string,
  ): Promise<SessionChange | null> {
    const session = await em
      .getRepository(Session)
      .findOne({ where: { honkId, status: SessionStatus.ACTIVE } });
    if (!session) return null;
    const participantIds = await this.presentIds(em, session.id);
    await this.end(em, session);
    return { sessionId: session.id, participantIds };
  }

  async leaveAll(userId: string): Promise<void> {
    for (const session of await this.listActive(userId)) {
      await this.leave(session.id, userId);
    }
  }

  async leave(sessionId: string, userId: string): Promise<void> {
    let participantIds: string[] = [];
    let ended = false;
    await this.dataSource.transaction(async (em) => {
      const session = await this.findActiveForUpdate(em, sessionId);
      const present = await em.getRepository(SessionParticipant).find({
        where: { sessionId, leftAt: IsNull() },
      });
      participantIds = present.map((p) => p.userId);
      if (session.creatorId === userId) {
        await this.end(em, session);
        ended = true;
        return;
      }
      const participants = em.getRepository(SessionParticipant);
      const mine = present.find((p) => p.userId === userId);
      if (!mine) throw new ForbiddenException('Not a participant');
      mine.leftAt = new Date();
      await participants.save(mine);
    });
    if (ended) {
      this.events.emitToMany(participantIds, 'session:ended', { sessionId });
    } else {
      this.events.emitToMany(participantIds, 'session:updated', {
        sessionId,
        leftUserId: userId,
      });
    }
  }

  async disband(sessionId: string, userId: string): Promise<void> {
    let participantIds: string[] = [];
    await this.dataSource.transaction(async (em) => {
      const session = await this.findActiveForUpdate(em, sessionId);
      if (session.creatorId !== userId) {
        throw new ForbiddenException('Only host can disband');
      }
      participantIds = await this.presentIds(em, sessionId);
      await this.end(em, session);
    });
    this.events.emitToMany(participantIds, 'session:ended', { sessionId });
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
    const allUserIds = [...new Set(present.map((p) => p.userId))];
    const users = allUserIds.length
      ? await this.dataSource
          .getRepository(User)
          .find({ where: { id: In(allUserIds) } })
      : [];
    const avatarMap = new Map(users.map((u) => [u.id, u.avatarUrl]));
    return sessions.map((s) =>
      this.toDto(
        s,
        present.filter((p) => p.sessionId === s.id),
        honkMap.get(s.honkId)?.gameId ?? 0,
        avatarMap,
      ),
    );
  }

  private async presentIds(
    em: EntityManager,
    sessionId: string,
  ): Promise<string[]> {
    const present = await em
      .getRepository(SessionParticipant)
      .find({ where: { sessionId, leftAt: IsNull() } });
    return present.map((p) => p.userId);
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
    avatarMap: Map<string, string | null> = new Map(),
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
        avatarUrl: avatarMap.get(p.userId) ?? null,
      })),
    };
  }
}
