import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import { GameFilterDto } from './dto/game-filter.dto';
import { GameDto } from './dto/game.dto';
import { Game } from './game.entity';
import { GamesService } from './games.service';

function toDto(g: Game & { isFavorite?: boolean }): GameDto {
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
    isFavorite: g.isFavorite ?? false,
  };
}

@Controller('games')
export class GamesController {
  constructor(private readonly gamesService: GamesService) {}

  @Get()
  async findAll(
    @Query() filter: GameFilterDto,
    @CurrentUserId() userId: string,
  ): Promise<GameDto[]> {
    return (await this.gamesService.findAll(filter, userId)).map(toDto);
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<GameDto> {
    return toDto(await this.gamesService.findById(id));
  }

  @Post(':id/favorite')
  @HttpCode(HttpStatus.NO_CONTENT)
  async addFavorite(
    @Param('id', ParseIntPipe) igdbId: number,
    @CurrentUserId() userId: string,
  ): Promise<void> {
    await this.gamesService.setFavorite(userId, igdbId, true);
  }

  @Delete(':id/favorite')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeFavorite(
    @Param('id', ParseIntPipe) igdbId: number,
    @CurrentUserId() userId: string,
  ): Promise<void> {
    await this.gamesService.setFavorite(userId, igdbId, false);
  }
}
