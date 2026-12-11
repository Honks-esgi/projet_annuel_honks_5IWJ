import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GameFilterDto } from './dto/game-filter.dto';
import { Game } from './game.entity';
import { UserFavoriteGame } from './user-favorite-game.entity';

@Injectable()
export class GamesService {
  constructor(
    @InjectRepository(Game)
    private readonly repo: Repository<Game>,
    @InjectRepository(UserFavoriteGame)
    private readonly favRepo: Repository<UserFavoriteGame>,
  ) {}

  async findAll(
    filter: GameFilterDto,
    userId: string,
  ): Promise<(Game & { isFavorite: boolean })[]> {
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
    const games = await qb.getMany();
    const favSet = new Set(
      (
        await this.favRepo.find({ where: { userId }, select: { igdbId: true } })
      ).map((f) => f.igdbId),
    );
    return games.map((g) =>
      Object.assign(g, { isFavorite: favSet.has(g.igdbId) }),
    );
  }

  async findById(igdbId: number): Promise<Game> {
    const game = await this.repo.findOne({ where: { igdbId, active: true } });
    if (!game) throw new NotFoundException(`Game ${igdbId} not found`);
    return game;
  }

  async setFavorite(
    userId: string,
    igdbId: number,
    favorite: boolean,
  ): Promise<void> {
    if (favorite) {
      await this.favRepo.upsert({ userId, igdbId }, ['userId', 'igdbId']);
    } else {
      await this.favRepo.delete({ userId, igdbId });
    }
  }
}
