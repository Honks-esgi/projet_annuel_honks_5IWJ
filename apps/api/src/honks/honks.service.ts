import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FriendsService } from '../friends/friends.service';
import { GamesService } from '../games/games.service';
import { Session } from '../sessions/session.entity';
import { SessionsService } from '../sessions/sessions.service';
import { CreateHonkDto } from './dto/create-honk.dto';
import { HonkDto, HonkRecipientDto } from './dto/honk.dto';
import { HonkRecipient, HonkResponse } from './honk-recipient.entity';
import { Honk, HonkStatus } from './honk.entity';

const TTL_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class HonksService {
  constructor(
    @InjectRepository(Honk)
    private readonly honkRepo: Repository<Honk>,
    @InjectRepository(HonkRecipient)
    private readonly recipientRepo: Repository<HonkRecipient>,
    @InjectRepository(Session)
    private readonly sessionRepo: Repository<Session>,
    private readonly sessionsService: SessionsService,
    private readonly gamesService: GamesService,
    private readonly friendsService: FriendsService,
  ) {}

  async create(creatorId: string, dto: CreateHonkDto): Promise<HonkDto> {
    await this.gamesService.findById(dto.gameId);
    const uniqueIds = [...new Set(dto.recipientIds)].filter(
      (id) => id !== creatorId,
    );
    if (!uniqueIds.length) throw new BadRequestException('No valid recipients');
    for (const rid of uniqueIds) {
      if (!(await this.friendsService.areFriends(creatorId, rid))) {
        throw new ForbiddenException('Recipients must be friends');
      }
    }
    const honk = await this.honkRepo.save({
      creatorId,
      gameId: dto.gameId,
      message: dto.message ?? null,
      status: HonkStatus.ACTIVE,
      expiresAt: new Date(Date.now() + TTL_MS),
    } as Honk);
    for (const userId of uniqueIds) {
      await this.recipientRepo.save({
        honkId: honk.id,
        userId,
      } as HonkRecipient);
    }
    const recipients = await this.recipientRepo.find({
      where: { honkId: honk.id },
    });
    return this.toDto(honk, recipients);
  }

  async respond(
    userId: string,
    honkId: string,
    action: 'accept' | 'decline',
  ): Promise<HonkDto> {
    const myRow = await this.recipientRepo
      .findOneOrFail({ where: { honkId, userId } })
      .catch(() => {
        throw new ForbiddenException('Not a recipient of this honk');
      });
    if (myRow.response !== HonkResponse.PENDING)
      throw new BadRequestException('Already responded');

    const honk = await this.honkRepo
      .findOneOrFail({ where: { id: honkId } })
      .catch(() => {
        throw new NotFoundException(`Honk ${honkId} not found`);
      });
    if (honk.status !== HonkStatus.ACTIVE || honk.expiresAt < new Date()) {
      throw new BadRequestException('Honk is no longer active');
    }

    myRow.response =
      action === 'accept' ? HonkResponse.ACCEPTED : HonkResponse.DECLINED;
    myRow.respondedAt = new Date();
    await this.recipientRepo.save(myRow);

    if (action === 'accept') {
      const accepted = await this.recipientRepo.find({
        where: { honkId, response: HonkResponse.ACCEPTED },
      });
      if (accepted.length === 1) {
        await this.sessionsService.createForHonk(
          honkId,
          honk.creatorId,
          userId,
        );
      } else {
        const sessions = await this.sessionRepo.find({
          where: { honkId },
        });
        if (sessions.length > 0) {
          await this.sessionsService.addParticipant(sessions[0].id, userId);
        }
      }
    }

    const recipients = await this.recipientRepo.find({ where: { honkId } });
    return this.toDto(honk, recipients);
  }

  async listReceived(userId: string): Promise<HonkDto[]> {
    const rows = await this.recipientRepo.find({ where: { userId } });
    return Promise.all(
      rows.map(async (r) => {
        const honk = await this.honkRepo.findOneOrFail({
          where: { id: r.honkId },
        });
        const recipients = await this.recipientRepo.find({
          where: { honkId: r.honkId },
        });
        return this.toDto(honk, recipients);
      }),
    );
  }

  async listSent(userId: string): Promise<HonkDto[]> {
    const honks = await this.honkRepo.find({ where: { creatorId: userId } });
    return Promise.all(
      honks.map(async (h) => {
        const recipients = await this.recipientRepo.find({
          where: { honkId: h.id },
        });
        return this.toDto(h, recipients);
      }),
    );
  }

  async cancel(honkId: string, userId: string): Promise<void> {
    const honk = await this.honkRepo
      .findOneOrFail({ where: { id: honkId } })
      .catch(() => {
        throw new NotFoundException(`Honk ${honkId} not found`);
      });
    if (honk.creatorId !== userId)
      throw new ForbiddenException('Only creator can cancel');
    await this.honkRepo.save({ ...honk, status: HonkStatus.CANCELLED });
  }

  private toDto(honk: Honk, recipients: HonkRecipient[]): HonkDto {
    return {
      id: honk.id,
      creatorId: honk.creatorId,
      gameId: honk.gameId,
      message: honk.message,
      status: honk.status,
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
