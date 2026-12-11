import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Brackets, In, Not, Repository } from 'typeorm';
import { UpdateUserDto } from './dto/update-user.dto';
import { User, UserRole } from './user.entity';

export const BCRYPT_ROUNDS = 12;
const SEARCH_LIMIT = 20;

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

  findWithSecretsById(id: string): Promise<User | null> {
    return this.withSecrets().where('u.id = :id', { id }).getOne();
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
    const user = this.repo.create({ ...data, password: hash });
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

  // 400 and not 401, the session itself is valid
  async assertPassword(id: string, password: string): Promise<void> {
    const user = await this.findWithSecretsById(id);
    if (!user) throw new NotFoundException(`User ${id} not found`);
    if (!(await bcrypt.compare(password, user.password)))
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
        refreshTokenHash: null,
      },
    );
  }

  async deleteAccount(id: string): Promise<void> {
    await this.repo.delete({ id });
  }

  private withSecrets() {
    return this.repo
      .createQueryBuilder('u')
      .addSelect('u.password')
      .addSelect('u.refreshTokenHash');
  }
}
