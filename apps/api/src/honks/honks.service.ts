import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, LessThan } from 'typeorm';
import { EventsGateway } from '../events/events.gateway';
import { FriendsService } from '../friends/friends.service';
import { GamesService } from '../games/games.service';
import { PushService } from '../notifications/push.service';
import { SessionChange, SessionsService } from '../sessions/sessions.service';
import { User } from '../users/user.entity';
import { CreateHonkDto } from './dto/create-honk.dto';
import { HonkDto, HonkRecipientDto } from './dto/honk.dto';
import { HonkRecipient, HonkResponse } from './honk-recipient.entity';
import { Honk, HonkStatus } from './honk.entity';

export const DEFAULT_TTL_MINUTES = 24 * 60;

@Injectable()
export class HonksService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly sessionsService: SessionsService,
    private readonly gamesService: GamesService,
    private readonly friendsService: FriendsService,
    private readonly events: EventsGateway,
    private readonly push: PushService,
  ) {}

  async create(creatorId: string, dto: CreateHonkDto): Promise<HonkDto> {
    const game = await this.gamesService.findById(dto.gameId);
    const recipientIds = [...new Set(dto.recipientIds)].filter(
      (id) => id !== creatorId,
    );
    if (!recipientIds.length) {
      throw new BadRequestException('No valid recipients');
    }
    if (!(await this.friendsService.areAllFriends(creatorId, recipientIds))) {
      throw new ForbiddenException('Recipients must be friends');
    }
    const ttl = dto.expiresInMinutes ?? DEFAULT_TTL_MINUTES;

    const created = await this.dataSource.transaction(async (em) => {
      const honk = await em.getRepository(Honk).save(
        em.getRepository(Honk).create({
          creatorId,
          gameId: dto.gameId,
          message: dto.message?.trim() || null,
          status: HonkStatus.ACTIVE,
          expiresAt: new Date(Date.now() + ttl * 60_000),
        }),
      );
      const recipients = await em
        .getRepository(HonkRecipient)
        .save(recipientIds.map((userId) => ({ honkId: honk.id, userId })));
      return this.toDto(honk, recipients, game.name);
    });
    // after commit, clients reload immediately
    this.events.emitToMany(recipientIds, 'honk:received', created);
    const creator = await this.dataSource
      .getRepository(User)
      .findOne({ where: { id: creatorId }, select: { username: true } });
    void this.push.send(recipientIds, {
      title: 'Nouveau Honk !',
      body: `${creator?.username ?? 'Un ami'} t'invite à jouer à ${created.gameName ?? 'un jeu'}`,
      data: { type: 'honk:received', honkId: created.id },
    });
    return created;
  }

  async respond(
    userId: string,
    honkId: string,
    action: 'accept' | 'decline',
  ): Promise<HonkDto> {
    let joined: SessionChange | null = null;
    const dto = await this.dataSource.transaction(async (em) => {
      // serialize concurrent answers
      const honk = await em.getRepository(Honk).findOne({
        where: { id: honkId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!honk) throw new NotFoundException(`Honk ${honkId} not found`);

      const recipients = em.getRepository(HonkRecipient);
      const myRow = await recipients.findOne({ where: { honkId, userId } });
      if (!myRow) throw new ForbiddenException('Not a recipient of this honk');
      if (myRow.response !== HonkResponse.PENDING) {
        throw new BadRequestException('Already responded');
      }
      if (this.effectiveStatus(honk) !== HonkStatus.ACTIVE) {
        throw new BadRequestException('Honk is no longer active');
      }

      myRow.response =
        action === 'accept' ? HonkResponse.ACCEPTED : HonkResponse.DECLINED;
      myRow.respondedAt = new Date();
      await recipients.save(myRow);

      if (action === 'accept') {
        joined = await this.sessionsService.joinForHonk(em, honk, userId);
      }
      const game = await this.gamesService
        .findById(honk.gameId)
        .catch(() => ({ name: `#${honk.gameId}` }));
      return this.toDto(
        honk,
        await recipients.find({ where: { honkId } }),
        game.name,
      );
    });
    this.events.emit(dto.creatorId, 'honk:responded', dto);
    this.notifySession(joined, 'session:updated', { joinedUserId: userId });
    if (action === 'accept') {
      const responder = await this.dataSource
        .getRepository(User)
        .findOne({ where: { id: userId }, select: { username: true } });
      void this.push.send([dto.creatorId], {
        title: 'Honk back !',
        body: `${responder?.username ?? 'Un ami'} accepte de jouer à ${dto.gameName ?? 'votre jeu'}`,
        data: { type: 'honk:responded', honkId: dto.id },
      });
    }
    return dto;
  }

  async listReceived(userId: string): Promise<HonkDto[]> {
    const mine = await this.dataSource
      .getRepository(HonkRecipient)
      .find({ where: { userId } });
    const honks = await this.dataSource.getRepository(Honk).find({
      where: { id: In(mine.map((r) => r.honkId)) },
      order: { createdAt: 'DESC' },
    });
    return this.withRecipients(honks);
  }

  async listSent(userId: string): Promise<HonkDto[]> {
    const honks = await this.dataSource.getRepository(Honk).find({
      where: { creatorId: userId },
      order: { createdAt: 'DESC' },
    });
    return this.withRecipients(honks);
  }

  async cancel(honkId: string, userId: string): Promise<void> {
    let ended: SessionChange | null = null;
    let recipientIds: string[] = [];
    await this.dataSource.transaction(async (em: EntityManager) => {
      const repo = em.getRepository(Honk);
      const honk = await repo.findOne({
        where: { id: honkId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!honk) throw new NotFoundException(`Honk ${honkId} not found`);
      if (honk.creatorId !== userId) {
        throw new ForbiddenException('Only creator can cancel');
      }
      if (honk.status === HonkStatus.CANCELLED) return;
      await repo.update({ id: honkId }, { status: HonkStatus.CANCELLED });
      const recipients = await em
        .getRepository(HonkRecipient)
        .find({ where: { honkId } });
      recipientIds = recipients.map((r) => r.userId);
      ended = await this.sessionsService.endForHonk(em, honkId);
    });
    this.events.emitToMany(recipientIds, 'honk:cancelled', { honkId });
    this.notifySession(ended, 'session:ended');
  }

  @Cron('0 * * * *')
  async cleanExpiredHonks(): Promise<void> {
    await this.dataSource
      .getRepository(Honk)
      .update(
        { status: HonkStatus.ACTIVE, expiresAt: LessThan(new Date()) },
        { status: HonkStatus.EXPIRED },
      );
  }

  private notifySession(
    change: SessionChange | null,
    event: string,
    extra: Record<string, string> = {},
  ): void {
    if (!change) return;
    const { sessionId, participantIds } = change;
    this.events.emitToMany(participantIds, event, { sessionId, ...extra });
  }

  private async withRecipients(honks: Honk[]): Promise<HonkDto[]> {
    if (!honks.length) return [];
    const [all, games] = await Promise.all([
      this.dataSource.getRepository(HonkRecipient).find({
        where: { honkId: In(honks.map((h) => h.id)) },
      }),
      Promise.all(
        [...new Set(honks.map((h) => h.gameId))].map((id) =>
          this.gamesService
            .findById(id)
            .catch(() => ({ igdbId: id, name: `#${id}` })),
        ),
      ),
    ]);
    const gameNames = new Map(games.map((g) => [g.igdbId, g.name]));
    return honks.map((h) =>
      this.toDto(
        h,
        all.filter((r) => r.honkId === h.id),
        gameNames.get(h.gameId) ?? `#${h.gameId}`,
      ),
    );
  }

  private effectiveStatus(honk: Honk): HonkStatus {
    if (honk.status === HonkStatus.ACTIVE && honk.expiresAt <= new Date()) {
      return HonkStatus.EXPIRED;
    }
    return honk.status;
  }

  private toDto(
    honk: Honk,
    recipients: HonkRecipient[],
    gameName: string,
  ): HonkDto {
    return {
      id: honk.id,
      creatorId: honk.creatorId,
      gameId: honk.gameId,
      gameName,
      message: honk.message,
      status: this.effectiveStatus(honk),
      expiresAt: honk.expiresAt,
      createdAt: honk.createdAt,
      recipients: recipients.map((r): HonkRecipientDto => ({
        id: r.id,
        userId: r.userId,
        response: r.response,
        respondedAt: r.respondedAt,
      })),
    };
  }
}
