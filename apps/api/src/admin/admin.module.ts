import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsModule } from '../events/events.module';
import { Game } from '../games/game.entity';
import { HonkRecipient } from '../honks/honk-recipient.entity';
import { Honk } from '../honks/honk.entity';
import { Platform } from '../platforms/platform.entity';
import { PlatformsModule } from '../platforms/platforms.module';
import { SessionParticipant } from '../sessions/session-participant.entity';
import { Session } from '../sessions/session.entity';
import { SessionsModule } from '../sessions/sessions.module';
import { User } from '../users/user.entity';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AppVersionController } from './app-version.controller';
import { GameLookupService } from './game-lookup.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Game,
      Platform,
      Session,
      SessionParticipant,
      Honk,
      HonkRecipient,
    ]),
    PlatformsModule,
    SessionsModule,
    EventsModule,
  ],
  controllers: [AdminController, AppVersionController],
  providers: [AdminService, GameLookupService],
})
export class AdminModule {}
