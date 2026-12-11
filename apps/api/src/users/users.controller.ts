import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import type { Express } from 'express';
import { ConfigService } from '@nestjs/config';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import { EventsGateway } from '../events/events.gateway';
import { AVATAR_DIR, removeAvatarFile } from './avatar-file';
import { SearchUsersDto } from './dto/search-users.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PublicUserDto, UserDto } from './dto/user.dto';
import { toPublicUserDto, toUserDto } from './dto/user.mapper';
import type { User } from './user.entity';
import { UsersService } from './users.service';

const AVATAR_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly config: ConfigService,
    private readonly events: EventsGateway,
  ) {}

  @Get('me')
  async getMe(@CurrentUserId() id: string): Promise<UserDto> {
    return toUserDto(await this.usersService.findById(id));
  }

  @Patch('me')
  async updateMe(
    @CurrentUserId() id: string,
    @Body() dto: UpdateUserDto,
  ): Promise<UserDto> {
    const user = await this.usersService.update(id, dto);
    if (dto.status) await this.events.broadcastStatus(id);
    return toUserDto(user);
  }

  @Post('me/avatar')
  @UseInterceptors(
    FileInterceptor('avatar', {
      storage: diskStorage({
        destination: AVATAR_DIR,
        filename: (req, file, cb) => {
          const { id } = req.user as User;
          // new name per upload avoids stale caches
          cb(null, `${id}-${randomUUID()}${AVATAR_EXT[file.mimetype]}`);
        },
      }),
      limits: { fileSize: AVATAR_MAX_BYTES },
      fileFilter: (_req, file, cb) => {
        if (file.mimetype in AVATAR_EXT) cb(null, true);
        else cb(new BadRequestException('Invalid image type'), false);
      },
    }),
  )
  async uploadAvatar(
    @CurrentUserId() id: string,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<UserDto> {
    if (!file) throw new BadRequestException('No file uploaded');
    const base = this.config.get<string>('API_BASE_URL') ?? '';
    const avatarUrl = `${base}/uploads/avatars/${file.filename}`;
    const previous = (await this.usersService.findById(id)).avatarUrl;
    const user = await this.usersService.update(id, { avatarUrl });
    await removeAvatarFile(id, previous);
    return toUserDto(user);
  }

  @Get('search')
  async search(
    @CurrentUserId() id: string,
    @Query() { q }: SearchUsersDto,
  ): Promise<PublicUserDto[]> {
    return (await this.usersService.search(id, q)).map(toPublicUserDto);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PublicUserDto> {
    return toPublicUserDto(await this.usersService.findById(id));
  }
}
