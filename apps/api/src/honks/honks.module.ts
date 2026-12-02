import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FriendsModule } from '../friends/friends.module';
import { GamesModule } from '../games/games.module';
import { Session } from '../sessions/session.entity';
import { SessionsModule } from '../sessions/sessions.module';
import { HonkRecipient } from './honk-recipient.entity';
import { Honk } from './honk.entity';
import { HonksController } from './honks.controller';
import { HonksService } from './honks.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Honk, HonkRecipient, Session]),
    SessionsModule,
    GamesModule,
    FriendsModule,
  ],
  controllers: [HonksController],
  providers: [HonksService],
  exports: [HonksService],
})
export class HonksModule {}
