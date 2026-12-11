import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { EventsGateway } from '../events/events.gateway';
import { FriendsService } from '../friends/friends.service';
import { MessageDto, SendMessageDto } from './dto/message.dto';
import { Message } from './message.entity';

@Injectable()
export class MessagesService {
  constructor(
    @InjectRepository(Message) private readonly messages: Repository<Message>,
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
    this.events.emit(dto.recipientId, 'message:received', this.toDto(msg));
    return this.toDto(msg);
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
    return rows.reverse().map((m) => this.toDto(m));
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

  private toDto(m: Message): MessageDto {
    return {
      id: m.id,
      senderId: m.senderId,
      recipientId: m.recipientId,
      content: m.content,
      createdAt: m.createdAt,
      readAt: m.readAt,
    };
  }
}
