import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomInt } from 'node:crypto';
import { Brackets, In, Not, Repository } from 'typeorm';
import { FriendshipStatus, Friendship } from '../friends/friendship.entity';
import { UserFavoriteGame } from '../games/user-favorite-game.entity';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserDto } from './dto/user.dto';
import { toUserDto } from './dto/user.mapper';
import { MailService } from '../mail/mail.service';
import { User, UserRole } from './user.entity';

const OTP_TTL_MS = 15 * 60 * 1000;

export const BCRYPT_ROUNDS = 12;
const SEARCH_LIMIT = 20;
const SUGGESTIONS_LIMIT = 10;

export type NewUser = {
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  password: string;
  role?: UserRole;
};

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
    @InjectRepository(Friendship)
    private readonly friendshipRepo: Repository<Friendship>,
    @InjectRepository(UserFavoriteGame)
    private readonly favoriteGameRepo: Repository<UserFavoriteGame>,
    private readonly mail: MailService,
  ) {}

  async findById(id: string): Promise<User> {
    const user = await this.repo.findOne({ where: { id } });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  findManyByIds(ids: string[]): Promise<User[]> {
    if (!ids.length) return Promise.resolve([]);
    return this.repo.find({ where: { id: In(ids) } });
  }

  // auth service only
  findWithSecretsByUsername(username: string): Promise<User | null> {
    return this.withSecrets()
      .where('u.username = :username', { username })
      .getOne();
  }

  // auth service only
  findWithSecretsByEmail(email: string): Promise<User | null> {
    return this.withSecrets().where('u.email = :email', { email }).getOne();
  }

  findWithSecretsById(id: string): Promise<User | null> {
    return this.withSecrets().where('u.id = :id', { id }).getOne();
  }

  findByEmail(email: string): Promise<User | null> {
    return this.repo.findOne({ where: { email: email.toLowerCase() } });
  }

  async createOAuthUser(data: {
    email: string;
    baseUsername: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
    emailVerified: boolean;
  }): Promise<User> {
    const cleanBase =
      data.baseUsername
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '')
        .slice(0, 16) || 'player';
    let candidate = cleanBase;
    for (let attempt = 0; attempt < 10; attempt++) {
      const taken = await this.repo.exists({ where: { username: candidate } });
      if (!taken) break;
      candidate = `${cleanBase.slice(0, 11)}_${randomInt(1000, 9999)}`;
    }
    const user = this.repo.create({
      email: data.email.toLowerCase(),
      username: candidate,
      firstName: data.firstName || candidate,
      lastName: data.lastName || 'Honks',
      avatarUrl: data.avatarUrl,
      emailVerified: data.emailVerified,
      password: null,
    });
    const saved = await this.repo.save(user);
    return this.findById(saved.id);
  }

  async assertAvailable(email: string, username: string): Promise<void> {
    const taken = await this.repo.findOne({
      where: [{ email }, { username }],
    });
    if (!taken) return;
    throw new ConflictException(
      taken.email === email ? 'Email already in use' : 'Username already taken',
    );
  }

  async create(data: NewUser): Promise<User> {
    const hash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
    const user = this.repo.create({
      ...data,
      password: hash,
      passwordChangedAt: new Date(),
    });
    const saved = await this.repo.save(user);
    return this.findById(saved.id);
  }

  async setRefreshTokenHash(id: string, hash: string | null): Promise<void> {
    await this.repo.update({ id }, { refreshTokenHash: hash });
  }

  async markLogin(id: string): Promise<void> {
    await this.repo.update({ id }, { lastLoginAt: new Date() });
  }

  async update(id: string, dto: UpdateUserDto): Promise<User> {
    const user = await this.findById(id);
    if (dto.username && dto.username !== user.username) {
      const taken = await this.repo.exists({
        where: { username: dto.username, id: Not(id) },
      });
      if (taken) throw new ConflictException('Username already taken');
    }
    Object.assign(user, dto);
    await this.repo.save(user);
    return this.findById(id);
  }

  search(requesterId: string, q: string): Promise<User[]> {
    const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    return this.repo
      .createQueryBuilder('u')
      .where('u.id <> :requesterId', { requesterId })
      .andWhere('u.isActive = true')
      .andWhere(
        new Brackets((qb) => {
          qb.where('u.username ILIKE :pattern', { pattern })
            .orWhere('u.firstName ILIKE :pattern', { pattern })
            .orWhere('u.lastName ILIKE :pattern', { pattern });
        }),
      )
      .orderBy('u.username', 'ASC')
      .take(SEARCH_LIMIT)
      .getMany();
  }

  async suggestions(requesterId: string): Promise<User[]> {
    const myGames = await this.favoriteGameRepo.find({
      where: { userId: requesterId },
    });

    const acceptedFriendIds = await this.friendshipRepo
      .createQueryBuilder('f')
      .select(
        `CASE WHEN f."requesterId" = :rid THEN f."receiverId" ELSE f."requesterId" END`,
        'friendId',
      )
      .where(
        '(f."requesterId" = :rid OR f."receiverId" = :rid) AND f.status = :accepted',
        {
          rid: requesterId,
          accepted: FriendshipStatus.ACCEPTED,
        },
      )
      .getRawMany<{ friendId: string }>();

    const excludeIds = [
      requesterId,
      ...acceptedFriendIds.map((r) => r.friendId),
    ];

    if (myGames.length === 0) {
      return this.repo
        .createQueryBuilder('u')
        .where('u.id NOT IN (:...excludeIds)', { excludeIds })
        .andWhere('u.isActive = true')
        .orderBy('u.createdAt', 'DESC')
        .take(SUGGESTIONS_LIMIT)
        .getMany();
    }

    const igdbIds = myGames.map((g) => g.igdbId);

    const rows = await this.favoriteGameRepo
      .createQueryBuilder('fg')
      .select('fg.userId', 'userId')
      .addSelect('COUNT(*)', 'commonCount')
      .where('fg.igdbId IN (:...igdbIds)', { igdbIds })
      .andWhere('fg.userId NOT IN (:...excludeIds)', { excludeIds })
      .groupBy('fg.userId')
      .orderBy('"commonCount"', 'DESC')
      .take(SUGGESTIONS_LIMIT)
      .getRawMany<{ userId: string; commonCount: string }>();

    if (rows.length === 0) {
      return this.repo
        .createQueryBuilder('u')
        .where('u.id NOT IN (:...excludeIds)', { excludeIds })
        .andWhere('u.isActive = true')
        .orderBy('u.createdAt', 'DESC')
        .take(SUGGESTIONS_LIMIT)
        .getMany();
    }

    const orderedIds = rows.map((r) => r.userId);
    const users = await this.repo.find({
      where: { id: In(orderedIds), isActive: true },
    });
    const byId = new Map(users.map((u) => [u.id, u]));
    return orderedIds
      .map((id) => byId.get(id))
      .filter((u): u is User => u !== undefined);
  }

  async generateOtp(userId: string): Promise<string> {
    const code = String(randomInt(100000, 999999));
    const hash = createHash('sha256').update(code).digest('hex');
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);
    await this.repo.update(
      { id: userId },
      { emailOtp: hash, emailOtpExpiresAt: expiresAt },
    );
    return code;
  }

  async verifyOtp(userId: string, code: string): Promise<void> {
    const user = await this.repo
      .createQueryBuilder('u')
      .addSelect('u.emailOtp')
      .where('u.id = :userId', { userId })
      .getOne();
    if (!user) throw new NotFoundException(`User ${userId} not found`);
    if (!user.emailOtp || !user.emailOtpExpiresAt)
      throw new BadRequestException(
        'Aucun code en attente, demande un nouveau',
      );
    if (new Date() > user.emailOtpExpiresAt)
      throw new BadRequestException('Code expiré, demande un nouveau');
    const incoming = createHash('sha256').update(code).digest('hex');
    if (incoming !== user.emailOtp)
      throw new BadRequestException('Code incorrect');
    await this.repo.update(
      { id: userId },
      { emailVerified: true, emailOtp: null, emailOtpExpiresAt: null },
    );
  }

  async sendVerificationEmail(user: Pick<User, 'id' | 'email'>): Promise<void> {
    const code = await this.generateOtp(user.id);
    await this.mail.sendOtp(user.email, code);
  }

  // 400 and not 401, the session itself is valid
  async assertPassword(id: string, password: string): Promise<void> {
    const user = await this.findWithSecretsById(id);
    if (!user) throw new NotFoundException(`User ${id} not found`);
    if (!user.password || !(await bcrypt.compare(password, user.password)))
      throw new BadRequestException('Current password is incorrect');
  }

  async changePassword(
    id: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    if (newPassword === currentPassword)
      throw new BadRequestException('New password must differ from current');
    await this.assertPassword(id, currentPassword);
    await this.repo.update(
      { id },
      {
        password: await bcrypt.hash(newPassword, BCRYPT_ROUNDS),
        passwordChangedAt: new Date(),
        refreshTokenHash: null,
      },
    );
  }

  async deleteAccount(id: string): Promise<void> {
    await this.repo.delete({ id });
  }

  async recordFailedLogin(user: User): Promise<Date | null> {
    const attempts = (user.failedLoginAttempts ?? 0) + 1;
    const lockedUntil =
      attempts >= 5 ? new Date(Date.now() + 15 * 60_000) : null;
    await this.repo.update(
      { id: user.id },
      { failedLoginAttempts: attempts, lockedUntil },
    );
    return lockedUntil;
  }

  async clearFailedLogins(id: string): Promise<void> {
    await this.repo.update(
      { id },
      { failedLoginAttempts: 0, lockedUntil: null },
    );
  }

  async exportUserData(id: string): Promise<{
    exportedAt: string;
    profile: UserDto;
  }> {
    const user = await this.findById(id);
    return {
      exportedAt: new Date().toISOString(),
      profile: toUserDto(user),
    };
  }

  async resetPasswordWithOtp(
    email: string,
    code: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.repo
      .createQueryBuilder('u')
      .addSelect(['u.emailOtp', 'u.emailOtpExpiresAt'])
      .where('u.email = :email', { email: email.toLowerCase() })
      .getOne();
    // treat unknown email as invalid code — no account enumeration
    if (!user || !user.emailOtp || !user.emailOtpExpiresAt)
      throw new BadRequestException('Code incorrect');
    if (new Date() > user.emailOtpExpiresAt)
      throw new BadRequestException('Code expiré, demande un nouveau');
    const incoming = createHash('sha256').update(code).digest('hex');
    if (incoming !== user.emailOtp)
      throw new BadRequestException('Code incorrect');
    const hashed = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await this.repo.update(
      { id: user.id },
      {
        password: hashed,
        passwordChangedAt: new Date(),
        emailOtp: null,
        emailOtpExpiresAt: null,
        refreshTokenHash: null,
      },
    );
  }

  private withSecrets() {
    return this.repo
      .createQueryBuilder('u')
      .addSelect('u.password')
      .addSelect('u.refreshTokenHash')
      .addSelect('u.failedLoginAttempts')
      .addSelect('u.lockedUntil');
  }
}
