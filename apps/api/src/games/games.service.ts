import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GameFilterDto } from './dto/game-filter.dto';
import { Game } from './game.entity';

@Injectable()
export class GamesService {
  constructor(
    @InjectRepository(Game)
    private readonly repo: Repository<Game>,
  ) {}

  async findAll(filter: GameFilterDto): Promise<Game[]> {
    if (!filter.platform) {
      return this.repo.find({ where: { active: true } });
    }
    return this.repo
      .createQueryBuilder('g')
      .where('g.active = true')
      .andWhere(":platform = ANY(string_to_array(g.platforms, ','))", {
        platform: filter.platform,
      })
      .getMany();
  }

  async findById(igdbId: number): Promise<Game> {
    try {
      return await this.repo.findOneOrFail({ where: { igdbId } });
    } catch {
      throw new NotFoundException(`Game ${igdbId} not found`);
    }
  }
}
