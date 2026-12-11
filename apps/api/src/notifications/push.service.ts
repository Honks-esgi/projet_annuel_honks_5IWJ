import { Injectable, Logger } from '@nestjs/common';
import Expo, { ExpoPushMessage } from 'expo-server-sdk';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity';

@Injectable()
export class PushService {
  private readonly expo = new Expo();
  private readonly logger = new Logger(PushService.name);

  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  async send(
    userIds: string[],
    message: Omit<ExpoPushMessage, 'to'>,
  ): Promise<void> {
    const rows = await this.users
      .createQueryBuilder('u')
      .select('u.expoPushToken')
      .where('u.id IN (:...ids)', { ids: userIds })
      .andWhere('u.expoPushToken IS NOT NULL')
      .getMany();

    const tokens = rows
      .map((u) => u.expoPushToken!)
      .filter((t) => Expo.isExpoPushToken(t));

    if (tokens.length === 0) return;

    const messages: ExpoPushMessage[] = tokens.map((to) => ({
      to,
      ...message,
    }));
    const chunks = this.expo.chunkPushNotifications(messages);

    for (const chunk of chunks) {
      try {
        await this.expo.sendPushNotificationsAsync(chunk);
      } catch (err) {
        this.logger.error('Push send error', err);
      }
    }
  }
}
