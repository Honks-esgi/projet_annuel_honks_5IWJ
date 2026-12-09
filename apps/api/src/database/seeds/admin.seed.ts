import '../../config/load-env';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../app.module';
import {
  PASSWORD_MESSAGE,
  PASSWORD_PATTERN,
} from '../../auth/dto/password-policy';
import { UserRole } from '../../users/user.entity';
import { UsersService } from '../../users/users.service';

const logger = new Logger('AdminSeed');

async function bootstrap() {
  const username = process.env.ADMIN_USERNAME ?? 'admin';
  const email = process.env.ADMIN_EMAIL ?? 'admin@honks.fr';
  const password = process.env.ADMIN_PASSWORD;
  if (!password || !PASSWORD_PATTERN.test(password)) {
    throw new Error(`ADMIN_PASSWORD must be set: ${PASSWORD_MESSAGE}`);
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    const usersService = app.get(UsersService);
    if (await usersService.findWithSecretsByUsername(username)) {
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
