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

  findAll(filter: GameFilterDto): Promise<Game[]> {
    const qb = this.repo
      .createQueryBuilder('g')
      .where('g.active = true')
      .orderBy('g.name', 'ASC');
    if (filter.platform) {
      qb.andWhere(
        "EXISTS (SELECT 1 FROM unnest(string_to_array(g.platforms, ',')) p WHERE lower(p) = lower(:platform))",
        { platform: filter.platform },
      );
    }
    return qb.getMany();
  }

  async findById(igdbId: number): Promise<Game> {
    const game = await this.repo.findOne({ where: { igdbId, active: true } });
    if (!game) throw new NotFoundException(`Game ${igdbId} not found`);
    return game;
  }
}
