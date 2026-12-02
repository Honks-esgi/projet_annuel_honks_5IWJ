import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UsersService } from '../users/users.service';
import { FriendDto, FriendshipDto } from './dto/friend.dto';
import { Friendship, FriendshipStatus } from './friendship.entity';

@Injectable()
export class FriendsService {
  constructor(
    @InjectRepository(Friendship)
    private readonly repo: Repository<Friendship>,
    private readonly usersService: UsersService,
  ) {}

  async sendRequest(
    currentUserId: string,
    targetUserId: string,
  ): Promise<FriendshipDto> {
    await this.usersService.findById(targetUserId);
    const existing = await this.repo.findOne({
      where: [
        { requesterId: currentUserId, receiverId: targetUserId },
        { requesterId: targetUserId, receiverId: currentUserId },
      ],
    });
    if (existing) throw new ConflictException('Friendship already exists');
    const saved = await this.repo.save({
      requesterId: currentUserId,
      receiverId: targetUserId,
    } as Friendship);
    return this.toFriendshipDto(saved);
  }

  async listReceived(currentUserId: string): Promise<FriendshipDto[]> {
    const rows = await this.repo.find({
      where: { receiverId: currentUserId, status: FriendshipStatus.PENDING },
    });
    return rows.map((r) => this.toFriendshipDto(r));
  }

  async listFriends(currentUserId: string): Promise<FriendDto[]> {
    const rows = await this.repo.find({
      where: [
        { requesterId: currentUserId, status: FriendshipStatus.ACCEPTED },
        { receiverId: currentUserId, status: FriendshipStatus.ACCEPTED },
      ],
    });
    return Promise.all(
      rows.map(async (f) => {
        const otherId =
          f.requesterId === currentUserId ? f.receiverId : f.requesterId;
        const user = await this.usersService.findById(otherId);
        return {
          friendshipId: f.id,
          userId: user.id,
          username: user.username,
          firstName: user.firstName,
          lastName: user.lastName,
          avatarUrl: user.avatarUrl,
        };
      }),
    );
  }

  async respond(
    currentUserId: string,
    id: string,
    action: 'accept' | 'decline',
  ): Promise<FriendshipDto> {
    const f = await this.repo.findOneOrFail({ where: { id } }).catch(() => {
      throw new NotFoundException(`Friendship ${id} not found`);
    });
    if (f.receiverId !== currentUserId)
      throw new ForbiddenException('Only receiver can respond');
    if (f.status !== FriendshipStatus.PENDING)
      throw new BadRequestException('Friendship is not pending');
    f.status =
      action === 'accept'
        ? FriendshipStatus.ACCEPTED
        : FriendshipStatus.DECLINED;
    await this.repo.save(f);
    const updated = await this.repo.findOneOrFail({ where: { id } });
    return this.toFriendshipDto(updated);
  }

  async removeFriend(currentUserId: string, id: string): Promise<void> {
    const f = await this.repo.findOneOrFail({ where: { id } }).catch(() => {
      throw new NotFoundException(`Friendship ${id} not found`);
    });
    if (f.requesterId !== currentUserId && f.receiverId !== currentUserId) {
      throw new ForbiddenException('Not your friendship');
    }
    if (f.status === FriendshipStatus.BLOCKED) {
      throw new ForbiddenException('Cannot remove a blocked friendship');
    }
    await this.repo.delete(id);
  }

  async areFriends(userA: string, userB: string): Promise<boolean> {
    const f = await this.repo.findOne({
      where: [
        {
          requesterId: userA,
          receiverId: userB,
          status: FriendshipStatus.ACCEPTED,
        },
        {
          requesterId: userB,
          receiverId: userA,
          status: FriendshipStatus.ACCEPTED,
        },
      ],
    });
    return !!f;
  }

  private toFriendshipDto(f: Friendship): FriendshipDto {
    return {
      id: f.id,
      requesterId: f.requesterId,
      receiverId: f.receiverId,
      status: f.status,
      createdAt: f.createdAt,
    };
  }
}
