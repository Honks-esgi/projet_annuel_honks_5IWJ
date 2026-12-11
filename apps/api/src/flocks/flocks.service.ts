import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { FriendsService } from '../friends/friends.service';
import { User } from '../users/user.entity';
import {
  CreateFlockDto,
  FlockDto,
  FlockMemberDto,
  RenameFlockDto,
} from './dto/flock.dto';
import { FlockMember } from './flock-member.entity';
import { Flock } from './flock.entity';

@Injectable()
export class FlocksService {
  constructor(
    @InjectRepository(Flock) private readonly flocks: Repository<Flock>,
    @InjectRepository(FlockMember)
    private readonly members: Repository<FlockMember>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly friends: FriendsService,
  ) {}

  async create(ownerId: string, dto: CreateFlockDto): Promise<FlockDto> {
    const flock = await this.flocks.save(
      this.flocks.create({ name: dto.name, ownerId }),
    );
    return this.toDto(flock, []);
  }

  async list(ownerId: string): Promise<FlockDto[]> {
    const flocks = await this.flocks.find({ where: { ownerId } });
    if (!flocks.length) return [];
    const flockIds = flocks.map((f) => f.id);
    const rows = await this.members.findBy({ flockId: In(flockIds) });
    const memberUserIds = [...new Set(rows.map((r) => r.userId))];
    const userMap = await this.buildUserMap(memberUserIds);
    return flocks.map((flock) => {
      const fms = rows.filter((r) => r.flockId === flock.id);
      return this.toDto(
        flock,
        fms.map((r) => userMap[r.userId]).filter(Boolean),
      );
    });
  }

  async get(ownerId: string, flockId: string): Promise<FlockDto> {
    const flock = await this.findOwned(ownerId, flockId);
    return this.loadDto(flock);
  }

  async rename(
    ownerId: string,
    flockId: string,
    dto: RenameFlockDto,
  ): Promise<FlockDto> {
    const flock = await this.findOwned(ownerId, flockId);
    flock.name = dto.name;
    await this.flocks.save(flock);
    return this.loadDto(flock);
  }

  async delete(ownerId: string, flockId: string): Promise<void> {
    const flock = await this.findOwned(ownerId, flockId);
    await this.members.delete({ flockId: flock.id });
    await this.flocks.delete(flock.id);
  }

  async addMember(
    ownerId: string,
    flockId: string,
    userId: string,
  ): Promise<FlockDto> {
    const flock = await this.findOwned(ownerId, flockId);
    if (userId === ownerId)
      throw new ForbiddenException('Cannot add yourself to a flock');
    const isFriend = await this.friends.areAllFriends(ownerId, [userId]);
    if (!isFriend) throw new ForbiddenException('User must be a friend');
    const exists = await this.members.findOne({
      where: { flockId: flock.id, userId },
    });
    if (!exists)
      await this.members.save(
        this.members.create({ flockId: flock.id, userId }),
      );
    return this.loadDto(flock);
  }

  async removeMember(
    ownerId: string,
    flockId: string,
    userId: string,
  ): Promise<void> {
    const flock = await this.findOwned(ownerId, flockId);
    await this.members.delete({ flockId: flock.id, userId });
  }

  private async findOwned(ownerId: string, flockId: string): Promise<Flock> {
    const flock = await this.flocks.findOne({ where: { id: flockId } });
    if (!flock) throw new NotFoundException('Flock not found');
    if (flock.ownerId !== ownerId) throw new ForbiddenException();
    return flock;
  }

  private async loadDto(flock: Flock): Promise<FlockDto> {
    const rows = await this.members.findBy({ flockId: flock.id });
    const userMap = await this.buildUserMap(rows.map((r) => r.userId));
    return this.toDto(
      flock,
      rows.map((r) => userMap[r.userId]).filter(Boolean),
    );
  }

  private async buildUserMap(
    userIds: string[],
  ): Promise<Record<string, FlockMemberDto>> {
    if (!userIds.length) return {};
    const us = await this.users.findBy({ id: In(userIds) });
    return Object.fromEntries(
      us.map((u: User) => [
        u.id,
        {
          userId: u.id,
          name: `${u.firstName} ${u.lastName}`,
          avatarUrl: u.avatarUrl,
        },
      ]),
    );
  }

  private toDto(flock: Flock, members: FlockMemberDto[]): FlockDto {
    return {
      id: flock.id,
      name: flock.name,
      ownerId: flock.ownerId,
      members,
      createdAt: flock.createdAt,
    };
  }
}
