import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, UserRole } from './user.entity';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
  ) {}

  async findById(id: string): Promise<User> {
    try {
      return await this.repo.findOneOrFail({ where: { id } });
    } catch {
      throw new NotFoundException(`User ${id} not found`);
    }
  }

  findByUsername(username: string): Promise<User | null> {
    return this.repo
      .createQueryBuilder('u')
      .addSelect('u.password')
      .addSelect('u.refreshTokenHash')
      .where('u.username = :username', { username })
      .getOne();
  }

  async create(data: {
    email: string;
    username: string;
    firstName: string;
    lastName: string;
    password: string;
    role?: UserRole;
  }): Promise<User> {
    const hash = await bcrypt.hash(data.password, 10);
    const user = this.repo.create({ ...data, password: hash });
    return this.repo.save(user);
  }

  async setRefreshTokenHash(id: string, hash: string | null): Promise<void> {
    await this.repo.update({ id }, { refreshTokenHash: hash });
  }

  async update(id: string, dto: UpdateUserDto): Promise<User> {
    const user = await this.findById(id);
    Object.assign(user, dto);
    await this.repo.save(user);
    return this.findById(id);
  }

  async search(q: string): Promise<User[]> {
    if (!q) return this.repo.find();
    return this.repo
      .createQueryBuilder('u')
      .where('u.username ILIKE :q', { q: `%${q}%` })
      .orWhere('u.firstName ILIKE :q', { q: `%${q}%` })
      .orWhere('u.lastName ILIKE :q', { q: `%${q}%` })
      .getMany();
  }
}
