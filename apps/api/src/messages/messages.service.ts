import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { EventsGateway } from '../events/events.gateway';
import { FriendsService } from '../friends/friends.service';
import { User } from '../users/user.entity';
import {
  ConversationSummaryDto,
  MessageDto,
  ReactionDto,
  SendMessageDto,
} from './dto/message.dto';
import { MessageReaction } from './message-reaction.entity';
import { Message } from './message.entity';

const ALLOWED_EMOJIS = ['👍', '👎', '❤️', '😢', '😊'] as const;

@Injectable()
export class MessagesService {
  constructor(
    @InjectRepository(Message) private readonly messages: Repository<Message>,
    @InjectRepository(MessageReaction)
    private readonly reactions: Repository<MessageReaction>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly events: EventsGateway,
    private readonly friends: FriendsService,
  ) {}

  private async assertFriends(a: string, b: string): Promise<void> {
    if (a === b) throw new ForbiddenException('Cannot message yourself');
    const ok = await this.friends.areAllFriends(a, [b]);
    if (!ok) throw new ForbiddenException('You can only message friends');
  }

  async send(senderId: string, dto: SendMessageDto): Promise<MessageDto> {
    await this.assertFriends(senderId, dto.recipientId);
    const msg = await this.messages.save(
      this.messages.create({
        senderId,
        recipientId: dto.recipientId,
        content: dto.content,
        readAt: null,
      }),
    );
    const result = this.toDto(msg, senderId, []);
    this.events.emit(dto.recipientId, 'message:received', result);
    return result;
  }

  async getConversation(
    userId: string,
    otherUserId: string,
    limit = 50,
    before?: string,
  ): Promise<MessageDto[]> {
    await this.assertFriends(userId, otherUserId);
    const qb = this.messages
      .createQueryBuilder('m')
      .where(
        '(m.senderId = :a AND m.recipientId = :b) OR (m.senderId = :b AND m.recipientId = :a)',
        { a: userId, b: otherUserId },
      )
      .orderBy('m.createdAt', 'DESC')
      .take(limit);

    if (before) {
      const ref = await this.messages.findOne({ where: { id: before } });
      if (ref) qb.andWhere('m.createdAt < :ts', { ts: ref.createdAt });
    }

    const rows = await qb.getMany();
    const messageIds = rows.map((m) => m.id);
    const allReactions = messageIds.length
      ? await this.reactions.findBy({ messageId: In(messageIds) })
      : [];

    return rows.reverse().map((m) =>
      this.toDto(
        m,
        userId,
        allReactions.filter((r) => r.messageId === m.id),
      ),
    );
  }

  async getConversations(userId: string): Promise<ConversationSummaryDto[]> {
    type ConvRow = {
      partner_id: string;
      last_message: string;
      last_message_at: Date;
      unread_count: number;
    };
    const rows: ConvRow[] = await this.messages.query(
      `WITH ranked AS (
        SELECT
          CASE WHEN "senderId" = $1 THEN "recipientId" ELSE "senderId" END as partner_id,
          content,
          "createdAt",
          CASE WHEN "recipientId" = $1 AND "readAt" IS NULL THEN 1 ELSE 0 END as is_unread,
          ROW_NUMBER() OVER (
            PARTITION BY CASE WHEN "senderId" = $1 THEN "recipientId" ELSE "senderId" END
            ORDER BY "createdAt" DESC
          ) as rn
        FROM message
        WHERE "senderId" = $1 OR "recipientId" = $1
      ),
      unread_counts AS (
        SELECT partner_id, SUM(is_unread)::int as unread_count
        FROM ranked GROUP BY partner_id
      ),
      latest AS (
        SELECT partner_id, content as last_message, "createdAt" as last_message_at
        FROM ranked WHERE rn = 1
      )
      SELECT l.partner_id, l.last_message, l.last_message_at, u.unread_count
      FROM latest l
      JOIN unread_counts u ON u.partner_id = l.partner_id
      ORDER BY l.last_message_at DESC`,
      [userId],
    );

    if (!rows.length) return [];

    const users = await this.dataSource
      .getRepository(User)
      .findBy({ id: In(rows.map((r) => r.partner_id)) });
    const userMap = new Map(users.map((u) => [u.id, u]));

    return rows.map((r) => {
      const u = userMap.get(r.partner_id);
      return {
        userId: r.partner_id,
        username: u?.username ?? '',
        firstName: u?.firstName ?? '',
        lastName: u?.lastName ?? '',
        avatarUrl: u?.avatarUrl ?? null,
        lastMessage: r.last_message,
        lastMessageAt: r.last_message_at,
        unreadCount: r.unread_count,
      };
    });
  }

  async toggleReaction(
    userId: string,
    messageId: string,
    emoji: string,
  ): Promise<MessageDto> {
    if (!(ALLOWED_EMOJIS as readonly string[]).includes(emoji)) {
      throw new BadRequestException('Invalid emoji');
    }

    const msg = await this.messages.findOne({ where: { id: messageId } });
    if (!msg) throw new NotFoundException('Message not found');
    if (msg.senderId !== userId && msg.recipientId !== userId) {
      throw new ForbiddenException('Not a participant');
    }

    const existing = await this.reactions.findOne({
      where: { messageId, userId, emoji },
    });
    if (existing) {
      await this.reactions.delete(existing.id);
    } else {
      await this.reactions.save(
        this.reactions.create({ messageId, userId, emoji }),
      );
    }

    const msgReactions = await this.reactions.findBy({ messageId });
    const dto = this.toDto(msg, userId, msgReactions);

    const otherId = msg.senderId === userId ? msg.recipientId : msg.senderId;
    this.events.emit(otherId, 'message:reaction', dto);

    return dto;
  }

  async markRead(readerId: string, otherUserId: string): Promise<void> {
    await this.assertFriends(readerId, otherUserId);
    await this.messages
      .createQueryBuilder()
      .update()
      .set({ readAt: () => 'NOW()' })
      .where('senderId = :s AND recipientId = :r AND readAt IS NULL', {
        s: otherUserId,
        r: readerId,
      })
      .execute();
    this.events.emit(otherUserId, 'message:read', { byUserId: readerId });
  }

  async unreadCount(userId: string): Promise<number> {
    return this.messages.count({
      where: { recipientId: userId, readAt: IsNull() },
    });
  }

  private toDto(
    m: Message,
    currentUserId: string,
    msgReactions: MessageReaction[],
  ): MessageDto {
    const emojiMap = new Map<string, { count: number; mine: boolean }>();
    for (const r of msgReactions) {
      const existing = emojiMap.get(r.emoji) ?? { count: 0, mine: false };
      emojiMap.set(r.emoji, {
        count: existing.count + 1,
        mine: existing.mine || r.userId === currentUserId,
      });
    }
    const reactions: ReactionDto[] = Array.from(emojiMap.entries()).map(
      ([emoji, { count, mine }]) => ({ emoji, count, mine }),
    );
    return {
      id: m.id,
      senderId: m.senderId,
      recipientId: m.recipientId,
      content: m.content,
      createdAt: m.createdAt,
      readAt: m.readAt,
      reactions,
    };
  }
}
