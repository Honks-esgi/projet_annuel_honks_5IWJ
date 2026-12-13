import { join } from 'node:path';
import { ServeStaticModule } from '@nestjs/serve-static';
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { EventsModule } from './events/events.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { databaseConnectionOptions } from './config/database.config';
import { validateEnv } from './config/env.validation';
import { FriendsModule } from './friends/friends.module';
import { GamesModule } from './games/games.module';
import { HealthModule } from './health/health.module';
import { HonksModule } from './honks/honks.module';
import { HttpMetricsInterceptor } from './http-metrics.interceptor';
import { MetricsModule } from './metrics/metrics.module';
import { PlatformsModule } from './platforms/platforms.module';
import { SessionsModule } from './sessions/sessions.module';
import { UsersModule } from './users/users.module';
import { AdminModule } from './admin/admin.module';
import { FlocksModule } from './flocks/flocks.module';
import { MessagesModule } from './messages/messages.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
      validate: validateEnv,
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          name: 'auth',
          ttl: config.getOrThrow<number>('THROTTLE_AUTH_TTL_MS'),
          limit: config.getOrThrow<number>('THROTTLE_AUTH_LIMIT'),
        },
      ],
    }),
    MetricsModule,
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        ...databaseConnectionOptions({
          DATABASE_URL: config.get('DATABASE_URL'),
          DB_HOST: config.get('DB_HOST'),
          DB_PORT: config.get('DB_PORT'),
          DB_USER: config.get('DB_USER'),
          DB_PASSWORD: config.get('DB_PASSWORD'),
          DB_NAME: config.get('DB_NAME'),
        }),
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),
    ScheduleModule.forRoot(),
    HealthModule,
    UsersModule,
    AuthModule,
    GamesModule,
    PlatformsModule,
    FriendsModule,
    SessionsModule,
    HonksModule,
    AdminModule,
    FlocksModule,
    MessagesModule,
    EventsModule,
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'uploads'),
      serveRoot: '/uploads',
      serveStaticOptions: {
        index: false,
        setHeaders: (res: { setHeader: (k: string, v: string) => void }) => {
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
          res.setHeader(
            'Content-Security-Policy',
            "default-src 'none'; sandbox",
          );
        },
      },
    }),
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_INTERCEPTOR, useClass: HttpMetricsInterceptor },
  ],
})
export class AppModule {}
