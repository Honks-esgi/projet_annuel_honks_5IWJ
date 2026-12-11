import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsModule } from '../events/events.module';
import { FriendsModule } from '../friends/friends.module';
import { GamesModule } from '../games/games.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SessionsModule } from '../sessions/sessions.module';
import { HonkRecipient } from './honk-recipient.entity';
import { Honk } from './honk.entity';
import { HonksController } from './honks.controller';
import { HonksService } from './honks.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Honk, HonkRecipient]),
    SessionsModule,
    GamesModule,
    FriendsModule,
    EventsModule,
    NotificationsModule,
  ],
  controllers: [HonksController],
  providers: [HonksService],
  exports: [HonksService],
})
export class HonksModule {}
