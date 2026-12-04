import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from '../../app.module';
import { UsersService } from '../../users/users.service';
import { UserRole } from '../../users/user.entity';

const logger = new Logger('AdminSeed');

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  try {
    const usersService = app.get(UsersService);

    const username = process.env.ADMIN_USERNAME ?? 'admin';
    const email = process.env.ADMIN_EMAIL ?? 'admin@honks.app';
    const password = process.env.ADMIN_PASSWORD;
    if (!password) {
      throw new Error('ADMIN_PASSWORD must be set to seed the admin user');
    }

    const existing = await usersService.findByUsername(username);
    if (existing) {
      logger.log(`Admin user "${username}" already exists, skipping.`);
      return;
    }

    await usersService.create({
      email,
      username,
      firstName: 'Admin',
      lastName: 'Honks',
      password,
      role: UserRole.ADMIN,
    });
    logger.log(`Admin user "${username}" created.`);
  } finally {
    await app.close();
  }
}

bootstrap().catch((err) => {
  logger.error('Failed to seed admin user', err);
  process.exit(1);
});
