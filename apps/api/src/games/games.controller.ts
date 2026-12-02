import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { GameFilterDto } from './dto/game-filter.dto';
import { GameDto } from './dto/game.dto';
import { Game } from './game.entity';
import { GamesService } from './games.service';

function toDto(g: Game): GameDto {
  return {
    igdbId: g.igdbId,
    name: g.name,
    slug: g.slug,
    coverUrl: g.coverUrl,
    genres: g.genres,
    platforms: g.platforms,
    onlineMax: g.onlineMax,
    offlineMax: g.offlineMax,
    active: g.active,
    updatedAt: g.updatedAt,
  };
}

@Controller('games')
export class GamesController {
  constructor(private readonly gamesService: GamesService) {}

  @Get()
  async findAll(@Query() filter: GameFilterDto): Promise<GameDto[]> {
    return (await this.gamesService.findAll(filter)).map(toDto);
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<GameDto> {
    return toDto(await this.gamesService.findById(id));
  }
}
