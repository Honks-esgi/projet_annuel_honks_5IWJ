import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import type { Express } from 'express';
import { ConfigService } from '@nestjs/config';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import { ChangePasswordDto } from './dto/change-password.dto';
import { SearchUsersDto } from './dto/search-users.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PublicUserDto, UserDto } from './dto/user.dto';
import { toPublicUserDto, toUserDto } from './dto/user.mapper';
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
    return toUserDto(await this.usersService.update(id, dto));
  }

  @Post('me/avatar')
  @UseInterceptors(
    FileInterceptor('avatar', {
      storage: diskStorage({
        destination: './uploads/avatars',
        filename: (req, file, cb) => {
          const userId =
            (req.user as { sub: string } | undefined)?.sub ?? 'unknown';
          cb(null, `${userId}${AVATAR_EXT[file.mimetype] ?? '.jpg'}`);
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
    return toUserDto(await this.usersService.update(id, { avatarUrl }));
  }

  @Post('me/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(ThrottlerGuard)
  async changePassword(
    @CurrentUserId() id: string,
    @Body() dto: ChangePasswordDto,
  ): Promise<void> {
    await this.usersService.changePassword(
      id,
      dto.currentPassword,
      dto.newPassword,
    );
  }

  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteMe(@CurrentUserId() id: string): Promise<void> {
    await this.usersService.deleteAccount(id);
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
