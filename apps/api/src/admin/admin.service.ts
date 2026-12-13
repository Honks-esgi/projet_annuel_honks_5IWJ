import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, IsNull, Repository } from 'typeorm';
import { EventsGateway } from '../events/events.gateway';
import { Game } from '../games/game.entity';
import { HonkRecipient } from '../honks/honk-recipient.entity';
import { Honk, HonkStatus } from '../honks/honk.entity';
import { Platform } from '../platforms/platform.entity';
import { SessionParticipant } from '../sessions/session-participant.entity';
import { Session, SessionStatus } from '../sessions/session.entity';
import { SessionsService } from '../sessions/sessions.service';
import { User, UserStatus } from '../users/user.entity';
import { AdminCreateGameDto, AdminUpdateGameDto } from './dto/admin-game.dto';
import { AdminUpdateUserDto } from './dto/admin-user.dto';

@Injectable()
export class AdminService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Game)
    private readonly gameRepo: Repository<Game>,
    @InjectRepository(Platform)
    private readonly platformRepo: Repository<Platform>,
    @InjectRepository(Session)
    private readonly sessionRepo: Repository<Session>,
    @InjectRepository(SessionParticipant)
    private readonly participantRepo: Repository<SessionParticipant>,
    @InjectRepository(Honk)
    private readonly honkRepo: Repository<Honk>,
    @InjectRepository(HonkRecipient)
    private readonly recipientRepo: Repository<HonkRecipient>,
    private readonly sessionsService: SessionsService,
    private readonly events: EventsGateway,
  ) {}

  async getStats() {
    const [
      totalUsers,
      activeUsers,
      onlineUsers,
      totalGames,
      activeGames,
      totalPlatforms,
      activePlatforms,
      activeSessions,
      activeHonks,
    ] = await Promise.all([
      this.userRepo.count(),
      this.userRepo.count({ where: { isActive: true } }),
      this.userRepo.count({ where: { status: UserStatus.ONLINE } }),
      this.gameRepo.count(),
      this.gameRepo.count({ where: { active: true } }),
      this.platformRepo.count(),
      this.platformRepo.count({ where: { active: true } }),
      this.sessionRepo.count({ where: { status: SessionStatus.ACTIVE } }),
      this.honkRepo.count({ where: { status: HonkStatus.ACTIVE } }),
    ]);

    return {
      totalUsers,
      activeUsers,
      onlineUsers,
      totalGames,
      activeGames,
      totalPlatforms,
      activePlatforms,
      activeSessions,
      activeHonks,
    };
  }

  async listUsers(q?: string) {
    if (q && q.trim()) {
      const term = `%${q.trim()}%`;
      return this.userRepo
        .createQueryBuilder('u')
        .where('u.username ILIKE :term', { term })
        .orWhere('u.email ILIKE :term', { term })
        .orWhere('u.firstName ILIKE :term', { term })
        .orWhere('u.lastName ILIKE :term', { term })
        .orderBy('u.createdAt', 'DESC')
        .getMany();
    }
    return this.userRepo.find({ order: { createdAt: 'DESC' } });
  }

  async updateUser(id: string, dto: AdminUpdateUserDto) {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    Object.assign(user, dto);
    await this.userRepo.save(user);
    return this.userRepo.findOneByOrFail({ id });
  }

  async deleteUser(id: string, currentAdminId: string) {
    if (id === currentAdminId) {
      throw new BadRequestException('Cannot delete your own admin account');
    }
    const result = await this.userRepo.delete({ id });
    if (!result.affected) {
      throw new NotFoundException(`User ${id} not found`);
    }
  }

  listGames() {
    return this.gameRepo.find({ order: { name: 'ASC' } });
  }

  async createGame(dto: AdminCreateGameDto) {
    const existing = await this.gameRepo.findOne({
      where: [{ igdbId: dto.igdbId }, { slug: dto.slug.trim() }],
    });
    if (existing) {
      throw new ConflictException(
        'Game with this IGDB ID or slug already exists',
      );
    }
    const game = this.gameRepo.create({
      igdbId: dto.igdbId,
      name: dto.name.trim(),
      slug: dto.slug.trim(),
      coverUrl: dto.coverUrl?.trim() || null,
      genres: dto.genres,
      platforms: dto.platforms,
      onlineMax: dto.onlineMax,
      offlineMax: dto.offlineMax,
      active: dto.active ?? true,
      updatedAt: new Date(),
    });
    return this.gameRepo.save(game);
  }

  async updateGame(igdbId: number, dto: AdminUpdateGameDto) {
    const game = await this.gameRepo.findOne({ where: { igdbId } });
    if (!game) throw new NotFoundException(`Game ${igdbId} not found`);
    Object.assign(game, dto);
    game.updatedAt = new Date();
    await this.gameRepo.save(game);
    return this.gameRepo.findOneByOrFail({ igdbId });
  }

  async deleteGame(igdbId: number) {
    const result = await this.gameRepo.delete({ igdbId });
    if (!result.affected) {
      throw new NotFoundException(`Game ${igdbId} not found`);
    }
  }

  async listSessions() {
    const sessions = await this.sessionRepo.find({
      order: { createdAt: 'DESC' },
    });
    if (sessions.length === 0) return [];

    const sessionIds = sessions.map((s) => s.id);
    const honkIds = [...new Set(sessions.map((s) => s.honkId))];
    const [participants, honks] = await Promise.all([
      this.participantRepo.find({ where: { sessionId: In(sessionIds) } }),
      honkIds.length
        ? this.honkRepo.find({ where: { id: In(honkIds) } })
        : Promise.resolve([]),
    ]);

    const gameIds = [...new Set(honks.map((h) => h.gameId))];
    const userIds = [
      ...new Set([
        ...sessions.map((s) => s.creatorId),
        ...participants.map((p) => p.userId),
      ]),
    ];

    const { gameMap, userMap } = await this.loadGamesAndUsers(gameIds, userIds);
    const honkMap = new Map(honks.map((h) => [h.id, h]));

    return sessions.map((s) => {
      const honk = honkMap.get(s.honkId);
      const game = honk ? gameMap.get(honk.gameId) : undefined;
      const creator = userMap.get(s.creatorId);
      const sessionParticipants = participants
        .filter((p) => p.sessionId === s.id && !p.leftAt)
        .map((p) => {
          const u = userMap.get(p.userId);
          return {
            userId: p.userId,
            username: u?.username ?? p.userId,
            role: p.role,
            joinedAt: p.joinedAt,
          };
        });

      return {
        id: s.id,
        honkId: s.honkId,
        creatorId: s.creatorId,
        creatorUsername: creator?.username ?? s.creatorId,
        gameName: game?.name ?? `Game #${honk?.gameId ?? '?'}`,
        gameCoverUrl: game?.coverUrl ?? null,
        status: s.status,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        participants: sessionParticipants,
      };
    });
  }

  async disbandSession(id: string) {
    const session = await this.sessionRepo.findOne({ where: { id } });
    if (!session) throw new NotFoundException(`Session ${id} not found`);
    const now = new Date();
    const activeParticipants = await this.participantRepo.find({
      where: { sessionId: id, leftAt: IsNull() },
      select: { userId: true },
    });
    const presentIds = activeParticipants.map((p) => p.userId);
    if (presentIds.length > 0) {
      await this.participantRepo.update(
        { sessionId: id, leftAt: IsNull() },
        { leftAt: now },
      );
    }
    session.status = SessionStatus.ENDED;
    session.endedAt = now;
    const saved = await this.sessionRepo.save(session);
    if (presentIds.length > 0) {
      this.events.emitToMany(presentIds, 'session:ended', { sessionId: id });
    }
    return saved;
  }

  async listHonks() {
    const honks = await this.honkRepo.find({ order: { createdAt: 'DESC' } });
    if (honks.length === 0) return [];

    const honkIds = honks.map((h) => h.id);
    const recipients = await this.recipientRepo.find({
      where: { honkId: In(honkIds) },
    });
    const gameIds = [...new Set(honks.map((h) => h.gameId))];
    const userIds = [
      ...new Set([
        ...honks.map((h) => h.creatorId),
        ...recipients.map((r) => r.userId),
      ]),
    ];

    const { gameMap, userMap } = await this.loadGamesAndUsers(gameIds, userIds);

    return honks.map((h) => {
      const game = gameMap.get(h.gameId);
      const creator = userMap.get(h.creatorId);
      return {
        id: h.id,
        creatorId: h.creatorId,
        creatorUsername: creator?.username ?? h.creatorId,
        gameId: h.gameId,
        gameName: game?.name ?? `Game #${h.gameId}`,
        message: h.message,
        status: h.status,
        expiresAt: h.expiresAt,
        createdAt: h.createdAt,
        recipients: recipients
          .filter((r) => r.honkId === h.id)
          .map((r) => ({
            id: r.id,
            userId: r.userId,
            username: userMap.get(r.userId)?.username ?? r.userId,
            response: r.response,
          })),
      };
    });
  }

  async cancelHonk(id: string): Promise<void> {
    const { ended, notifyIds } = await this.dataSource.transaction(
      async (em: EntityManager) => {
        const repo = em.getRepository(Honk);
        const honk = await repo.findOne({
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!honk) throw new NotFoundException(`Honk ${id} not found`);

        let ids: string[] = [];
        if (honk.status !== HonkStatus.CANCELLED) {
          await repo.update({ id }, { status: HonkStatus.CANCELLED });
          const recipients = await em
            .getRepository(HonkRecipient)
            .find({ where: { honkId: id } });
          ids = [
            ...new Set([honk.creatorId, ...recipients.map((r) => r.userId)]),
          ];
        }
        const sessionChange = await this.sessionsService.endForHonk(em, id);
        return { ended: sessionChange, notifyIds: ids };
      },
    );
    if (notifyIds.length > 0) {
      this.events.emitToMany(notifyIds, 'honk:cancelled', { honkId: id });
    }
    if (ended) {
      this.events.emitToMany(ended.participantIds, 'session:ended', {
        sessionId: ended.sessionId,
      });
    }
  }

  private async loadGamesAndUsers(gameIds: number[], userIds: string[]) {
    const [games, users] = await Promise.all([
      gameIds.length
        ? this.gameRepo.find({ where: { igdbId: In(gameIds) } })
        : Promise.resolve([]),
      userIds.length
        ? this.userRepo.find({ where: { id: In(userIds) } })
        : Promise.resolve([]),
    ]);
    return {
      gameMap: new Map(games.map((g) => [g.igdbId, g])),
      userMap: new Map(users.map((u) => [u.id, u])),
    };
  }
}
