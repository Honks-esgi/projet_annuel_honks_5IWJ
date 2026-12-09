import '../../config/load-env';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from '../../app.module';
import { Friendship, FriendshipStatus } from '../../friends/friendship.entity';
import { UsersService } from '../../users/users.service';

export const DEMO_PASSWORD = 'Honks-Demo-2026!';
const DEMO_USERS = [
  { username: 'alice', firstName: 'Alice', lastName: 'Martin' },
  { username: 'bob', firstName: 'Bob', lastName: 'Durand' },
  { username: 'chloe', firstName: 'Chloé', lastName: 'Bernard' },
];

const logger = new Logger('DemoSeed');

async function bootstrap() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo seed is disabled in production');
  }
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    const usersService = app.get(UsersService);
    const ids: string[] = [];
    for (const u of DEMO_USERS) {
      const existing = await usersService.findWithSecretsByUsername(u.username);
      const user =
        existing ??
        (await usersService.create({
          ...u,
          email: `${u.username}@demo.honks.fr`,
          password: DEMO_PASSWORD,
        }));
      ids.push(user.id);
    }

    const friendships = app.get(DataSource).getRepository(Friendship);
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const exists = await friendships.exists({
          where: [
            { requesterId: ids[i], receiverId: ids[j] },
            { requesterId: ids[j], receiverId: ids[i] },
          ],
        });
        if (!exists) {
          await friendships.save({
            requesterId: ids[i],
            receiverId: ids[j],
            status: FriendshipStatus.ACCEPTED,
          });
        }
      }
    }
    logger.log(
      `Demo accounts ready: ${DEMO_USERS.map((u) => u.username).join(', ')} / ${DEMO_PASSWORD}`,
    );
  } finally {
    await app.close();
  }
}

bootstrap().catch((err) => {
  logger.error('Failed to seed demo data', err);
  process.exit(1);
});
