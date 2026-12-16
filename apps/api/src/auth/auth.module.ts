import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtSignOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsModule } from '../events/events.module';
import { MailModule } from '../mail/mail.module';
import { SessionsModule } from '../sessions/sessions.module';
import { UsersModule } from '../users/users.module';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { LocalStrategy } from './local.strategy';
import { OAuthController } from './oauth.controller';
import { OAuthService } from './oauth.service';
import { UserLinkedAccount } from './user-linked-account.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserLinkedAccount]),
    UsersModule,
    MailModule,
    SessionsModule,
    EventsModule,
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: config.getOrThrow<string>('JWT_EXPIRES_IN'),
        } as JwtSignOptions,
      }),
    }),
  ],
  providers: [
    AuthService,
    AccountService,
    OAuthService,
    LocalStrategy,
    JwtStrategy,
  ],
  controllers: [AuthController, AccountController, OAuthController],
  exports: [AuthService],
})
export class AuthModule {}
