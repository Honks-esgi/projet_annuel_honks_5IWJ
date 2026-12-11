import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import { CreatePlatformDto } from '../platforms/dto/create-platform.dto';
import { UpdatePlatformDto } from '../platforms/dto/update-platform.dto';
import { PlatformsService } from '../platforms/platforms.service';
import { UserRole } from '../users/user.entity';
import { AdminService } from './admin.service';
import { AdminCreateGameDto, AdminUpdateGameDto } from './dto/admin-game.dto';
import { AdminUpdateUserDto } from './dto/admin-user.dto';
import { GameLookupService } from './game-lookup.service';

@UseGuards(RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly platformsService: PlatformsService,
    private readonly gameLookupService: GameLookupService,
  ) {}

  @Get('stats')
  getStats() {
    return this.adminService.getStats();
  }

  // --- Users ---
  @Get('users')
  listUsers(@Query('q') q?: string) {
    return this.adminService.listUsers(q);
  }

  @Patch('users/:id')
  updateUser(@Param('id') id: string, @Body() dto: AdminUpdateUserDto) {
    return this.adminService.updateUser(id, dto);
  }

  @Delete('users/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteUser(@Param('id') id: string, @CurrentUserId() adminId: string) {
    return this.adminService.deleteUser(id, adminId);
  }

  // --- Games ---
  @Get('games/lookup')
  lookupGames(@Query('q') q = '') {
    return this.gameLookupService.lookup(q);
  }

  @Get('games')
  listGames() {
    return this.adminService.listGames();
  }

  @Post('games')
  createGame(@Body() dto: AdminCreateGameDto) {
    return this.adminService.createGame(dto);
  }

  @Patch('games/:id')
  updateGame(
    @Param('id', ParseIntPipe) igdbId: number,
    @Body() dto: AdminUpdateGameDto,
  ) {
    return this.adminService.updateGame(igdbId, dto);
  }

  @Delete('games/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteGame(@Param('id', ParseIntPipe) igdbId: number) {
    return this.adminService.deleteGame(igdbId);
  }

  // --- Platforms ---
  @Get('platforms')
  listPlatforms() {
    return this.platformsService.findAll();
  }

  @Post('platforms')
  createPlatform(@Body() dto: CreatePlatformDto) {
    return this.platformsService.create(dto);
  }

  @Patch('platforms/:id')
  updatePlatform(@Param('id') id: string, @Body() dto: UpdatePlatformDto) {
    return this.platformsService.update(id, dto);
  }

  @Delete('platforms/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deletePlatform(@Param('id') id: string) {
    return this.platformsService.remove(id);
  }

  // --- Sessions & Honks ---
  @Get('sessions')
  listSessions() {
    return this.adminService.listSessions();
  }

  @Delete('sessions/:id/disband')
  @HttpCode(HttpStatus.NO_CONTENT)
  async disbandSession(@Param('id') id: string) {
    await this.adminService.disbandSession(id);
  }

  @Get('honks')
  listHonks() {
    return this.adminService.listHonks();
  }

  @Delete('honks/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async cancelHonk(@Param('id') id: string) {
    await this.adminService.cancelHonk(id);
  }
}
