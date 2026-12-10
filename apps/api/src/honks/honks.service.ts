import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';
import { EventsGateway } from '../events/events.gateway';
import { FriendsService } from '../friends/friends.service';
import { GamesService } from '../games/games.service';
import { SessionsService } from '../sessions/sessions.service';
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
  ) {}

  async create(creatorId: string, dto: CreateHonkDto): Promise<HonkDto> {
    await this.gamesService.findById(dto.gameId);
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

    return this.dataSource.transaction(async (em) => {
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
      const created = this.toDto(honk, recipients);
      this.events.emitToMany(recipientIds, 'honk:received', created);
      return created;
    });
  }

  async respond(
    userId: string,
    honkId: string,
    action: 'accept' | 'decline',
  ): Promise<HonkDto> {
    return this.dataSource.transaction(async (em) => {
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
        await this.sessionsService.joinForHonk(em, honk, userId);
      }
      const dto = this.toDto(
        honk,
        await recipients.find({ where: { honkId } }),
      );
      this.events.emit(honk.creatorId, 'honk:responded', dto);
      return dto;
    });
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
      await this.sessionsService.endForHonk(em, honkId);
    });
  }

  private async withRecipients(honks: Honk[]): Promise<HonkDto[]> {
    if (!honks.length) return [];
    const all = await this.dataSource.getRepository(HonkRecipient).find({
      where: { honkId: In(honks.map((h) => h.id)) },
    });
    return honks.map((h) =>
      this.toDto(
        h,
        all.filter((r) => r.honkId === h.id),
      ),
    );
  }

  private effectiveStatus(honk: Honk): HonkStatus {
    if (honk.status === HonkStatus.ACTIVE && honk.expiresAt <= new Date()) {
      return HonkStatus.EXPIRED;
    }
    return honk.status;
  }

  private toDto(honk: Honk, recipients: HonkRecipient[]): HonkDto {
    return {
      id: honk.id,
      creatorId: honk.creatorId,
      gameId: honk.gameId,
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
