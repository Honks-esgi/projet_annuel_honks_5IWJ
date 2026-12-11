import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FriendsModule } from '../friends/friends.module';
import { User } from '../users/user.entity';
import { FlockMember } from './flock-member.entity';
import { Flock } from './flock.entity';
import { FlocksController } from './flocks.controller';
import { FlocksService } from './flocks.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Flock, FlockMember, User]),
    FriendsModule,
  ],
  controllers: [FlocksController],
  providers: [FlocksService],
  exports: [FlocksService],
})
export class FlocksModule {}
