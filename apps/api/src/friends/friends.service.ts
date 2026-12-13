import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { EventsGateway } from '../events/events.gateway';
import { PushService } from '../notifications/push.service';
import { toPublicUserDto } from '../users/dto/user.mapper';
import { UsersService } from '../users/users.service';
import { FriendDto, FriendRequestDto, FriendshipDto } from './dto/friend.dto';
import { Friendship, FriendshipStatus } from './friendship.entity';

@Injectable()
export class FriendsService {
  constructor(
    @InjectRepository(Friendship)
    private readonly repo: Repository<Friendship>,
    private readonly usersService: UsersService,
    private readonly events: EventsGateway,
    private readonly push: PushService,
  ) {}

  async sendRequest(
    currentUserId: string,
    targetUserId: string,
  ): Promise<FriendshipDto> {
    if (currentUserId === targetUserId) {
      throw new BadRequestException('Cannot send a friend request to yourself');
    }
    await this.usersService.findById(targetUserId);
    const existing = await this.findPair(currentUserId, targetUserId);
    if (existing?.status === FriendshipStatus.BLOCKED) {
      throw new ForbiddenException('Friend request not allowed');
    }
    if (existing && existing.status !== FriendshipStatus.DECLINED) {
      throw new ConflictException('Friendship already exists');
    }
    const [senderUser] = await Promise.all([
      this.usersService.findById(currentUserId),
    ]);
    const saved = await this.repo.save({
      ...(existing ?? {}),
      requesterId: currentUserId,
      receiverId: targetUserId,
      status: FriendshipStatus.PENDING,
    } as Friendship);
    const dto = this.toFriendshipDto(saved);
    this.events.emit(targetUserId, 'friend_request:received', dto);
    void this.push
      .send([targetUserId], {
        title: "Nouvelle demande d'ami",
        body: `${senderUser.username} veut être ton ami`,
      })
      .catch(() => {});
    return dto;
  }

  async listReceived(currentUserId: string): Promise<FriendRequestDto[]> {
    const rows = await this.repo.find({
      where: { receiverId: currentUserId, status: FriendshipStatus.PENDING },
      order: { createdAt: 'DESC' },
    });
    const requesters = await this.usersService.findManyByIds(
      rows.map((r) => r.requesterId),
    );
    return rows.flatMap((r) => {
      const requester = requesters.find((u) => u.id === r.requesterId);
      return requester
        ? [
            {
              ...this.toFriendshipDto(r),
              requester: toPublicUserDto(requester),
            },
          ]
        : [];
    });
  }

  async listFriends(currentUserId: string): Promise<FriendDto[]> {
    const rows = await this.repo.find({
      where: [
        { requesterId: currentUserId, status: FriendshipStatus.ACCEPTED },
        { receiverId: currentUserId, status: FriendshipStatus.ACCEPTED },
      ],
    });
    const otherId = (f: Friendship) =>
      f.requesterId === currentUserId ? f.receiverId : f.requesterId;
    const users = await this.usersService.findManyByIds(rows.map(otherId));
    return rows.flatMap((f) => {
      const user = users.find((u) => u.id === otherId(f));
      return user
        ? [
            {
              friendshipId: f.id,
              userId: user.id,
              username: user.username,
              firstName: user.firstName,
              lastName: user.lastName,
              avatarUrl: user.avatarUrl,
              status: user.status,
            },
          ]
        : [];
    });
  }

  async respond(
    currentUserId: string,
    id: string,
    action: 'accept' | 'decline',
  ): Promise<FriendshipDto> {
    const f = await this.findOneOrThrow(id);
    if (f.receiverId !== currentUserId)
      throw new ForbiddenException('Only receiver can respond');
    if (f.status !== FriendshipStatus.PENDING)
      throw new BadRequestException('Friendship is not pending');
    f.status =
      action === 'accept'
        ? FriendshipStatus.ACCEPTED
        : FriendshipStatus.DECLINED;
    const dto = this.toFriendshipDto(await this.repo.save(f));
    if (action === 'accept') {
      this.events.emit(f.requesterId, 'friend_request:accepted', dto);
      const acceptor = await this.usersService.findById(currentUserId);
      void this.push
        .send([f.requesterId], {
          title: 'Demande acceptée',
          body: `${acceptor.username} a accepté ta demande d'ami`,
        })
        .catch(() => {});
    }
    return dto;
  }

  async removeFriend(currentUserId: string, id: string): Promise<void> {
    const f = await this.findOneOrThrow(id);
    if (f.requesterId !== currentUserId && f.receiverId !== currentUserId) {
      throw new ForbiddenException('Not your friendship');
    }
    if (f.status === FriendshipStatus.BLOCKED) {
      throw new ForbiddenException('Cannot remove a blocked friendship');
    }
    await this.repo.delete(id);
  }

  async areAllFriends(userId: string, others: string[]): Promise<boolean> {
    if (!others.length) return true;
    const count = await this.repo.count({
      where: [
        {
          requesterId: userId,
          receiverId: In(others),
          status: FriendshipStatus.ACCEPTED,
        },
        {
          requesterId: In(others),
          receiverId: userId,
          status: FriendshipStatus.ACCEPTED,
        },
      ],
    });
    return count === others.length;
  }

  private findPair(a: string, b: string): Promise<Friendship | null> {
    return this.repo.findOne({
      where: [
        { requesterId: a, receiverId: b },
        { requesterId: b, receiverId: a },
      ],
    });
  }

  private async findOneOrThrow(id: string): Promise<Friendship> {
    const f = await this.repo.findOne({ where: { id } });
    if (!f) throw new NotFoundException(`Friendship ${id} not found`);
    return f;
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
