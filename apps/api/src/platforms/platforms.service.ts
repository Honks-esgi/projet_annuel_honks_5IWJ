import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreatePlatformDto } from './dto/create-platform.dto';
import { UpdatePlatformDto } from './dto/update-platform.dto';
import { Platform } from './platform.entity';

@Injectable()
export class PlatformsService {
  constructor(
    @InjectRepository(Platform)
    private readonly repo: Repository<Platform>,
  ) {}

  findActive(): Promise<Platform[]> {
    return this.repo.find({
      where: { active: true },
      order: { sortOrder: 'ASC', label: 'ASC' },
    });
  }

  findAll(): Promise<Platform[]> {
    return this.repo.find({
      order: { sortOrder: 'ASC', label: 'ASC' },
    });
  }

  async create(dto: CreatePlatformDto): Promise<Platform> {
    const normalizedKey = dto.key.trim().toUpperCase();
    const existing = await this.repo.findOne({ where: { key: normalizedKey } });
    if (existing) {
      throw new ConflictException(
        `Platform key "${normalizedKey}" already exists`,
      );
    }
    const entity = this.repo.create({
      key: normalizedKey,
      label: dto.label.trim(),
      active: dto.active ?? true,
      sortOrder: dto.sortOrder ?? 0,
    });
    return this.repo.save(entity);
  }

  async update(id: string, dto: UpdatePlatformDto): Promise<Platform> {
    const platform = await this.repo.findOne({ where: { id } });
    if (!platform) {
      throw new NotFoundException(`Platform ${id} not found`);
    }
    if (dto.key !== undefined) {
      platform.key = dto.key.trim().toUpperCase();
    }
    if (dto.label !== undefined) {
      platform.label = dto.label.trim();
    }
    if (dto.active !== undefined) {
      platform.active = dto.active;
    }
    if (dto.sortOrder !== undefined) {
      platform.sortOrder = dto.sortOrder;
    }
    await this.repo.save(platform);
    return this.repo.findOneByOrFail({ id });
  }

  async remove(id: string): Promise<void> {
    const result = await this.repo.delete({ id });
    if (!result.affected) {
      throw new NotFoundException(`Platform ${id} not found`);
    }
  }
}
