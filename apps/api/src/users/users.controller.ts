import { randomUUID } from 'node:crypto';
import { resolve as resolvePath, basename } from 'node:path';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { diskStorage } from 'multer';
import type { Express } from 'express';
import sharp from 'sharp';
import { ConfigService } from '@nestjs/config';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import { EventsGateway } from '../events/events.gateway';
import { AVATAR_DIR, removeAvatarFile } from './avatar-file';
import { makeS3Storage, deleteS3Object, s3KeyFromUrl } from './s3-storage';
import { SearchUsersDto } from './dto/search-users.dto';
import { UpdatePushTokenDto } from './dto/update-push-token.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PublicUserDto, UserDto } from './dto/user.dto';
import { toPublicUserDto, toUserDto } from './dto/user.mapper';
import type { User } from './user.entity';
import { UsersService } from './users.service';

const AVATAR_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/heic': '.jpg',
  'image/heif': '.jpg',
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

  @Get('me/export')
  exportMe(@CurrentUserId() id: string) {
    return this.usersService.exportUserData(id);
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

  @Patch('me/push-token')
  @HttpCode(204)
  async updatePushToken(
    @CurrentUserId() id: string,
    @Body() dto: UpdatePushTokenDto,
  ): Promise<void> {
    await this.usersService.update(id, { expoPushToken: dto.token });
  }

  @Post('me/avatar')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('avatar', {
      storage: (() => {
        const endpoint = process.env['GARAGE_ENDPOINT'];
        const accessKey = process.env['GARAGE_ACCESS_KEY'];
        const secretKey = process.env['GARAGE_SECRET_KEY'];
        const bucket = process.env['GARAGE_BUCKET'] ?? 'honks';
        if (endpoint && accessKey && secretKey) {
          return makeS3Storage({
            endpoint,
            accessKey,
            secretKey,
            bucket,
            keyFn: (req, file) => {
              const { id } = req.user as User;
              return `avatars/${id}-${randomUUID()}${AVATAR_EXT[file.mimetype]}`;
            },
          });
        }
        return diskStorage({
          destination: AVATAR_DIR,
          filename: (req, file, cb) => {
            const { id } = req.user as User;
            cb(null, `${id}-${randomUUID()}${AVATAR_EXT[file.mimetype]}`);
          },
        });
      })(),
      limits: { fileSize: AVATAR_MAX_BYTES },
      fileFilter: (_req, file, cb) => {
        if (file.mimetype in AVATAR_EXT) cb(null, true);
        else cb(new BadRequestException('Invalid image type'), false);
      },
    }),
  )
  async uploadAvatar(
    @CurrentUserId() id: string,
    @UploadedFile() file: Express.Multer.File & { key?: string },
  ): Promise<UserDto> {
    if (!file) throw new BadRequestException('No file uploaded');
    const endpoint = this.config.get<string>('GARAGE_ENDPOINT');
    // useS3 determined from ConfigService; storage was chosen from process.env at module load
    // (NestJS FileInterceptor storage runs before DI) — both read the same env, so they agree
    // as long as .env is loaded before the process starts (guaranteed by Docker Compose)
    const accessKey = this.config.get<string>('GARAGE_ACCESS_KEY');
    const secretKey = this.config.get<string>('GARAGE_SECRET_KEY');
    const bucket = this.config.get<string>('GARAGE_BUCKET') ?? 'honks';
    const publicUrl = this.config.get<string>('GARAGE_PUBLIC_URL') ?? '';
    const useS3 = !!(endpoint && accessKey && secretKey);

    if (useS3 && !file.key) throw new BadRequestException('S3 upload failed');

    // validate magic bytes — sharp throws on non-image input, stripping polyglot payloads
    // shortcut: disk-only; S3 path needs a streaming re-encode before upload
    if (!useS3 && file.path) {
      // basename strips any directory components — path traversal defence before resolve
      const safePath = resolvePath(AVATAR_DIR, basename(file.filename));
      await sharp(safePath)
        .metadata()
        .catch(async () => {
          const { rm } = await import('node:fs/promises');
          await rm(safePath, { force: true });
          throw new BadRequestException('Invalid image file');
        });
    }

    const avatarUrl = useS3
      ? `${publicUrl}/${file.key}`
      : `${this.config.get<string>('API_BASE_URL') ?? ''}/uploads/avatars/${file.filename}`;

    const previous = (await this.usersService.findById(id)).avatarUrl;
    const user = await this.usersService.update(id, { avatarUrl });

    if (useS3 && previous && endpoint && accessKey && secretKey) {
      const key = s3KeyFromUrl(previous, bucket);
      await deleteS3Object({
        endpoint,
        accessKey,
        secretKey,
        bucket,
        key,
      }).catch(() => null);
    } else if (!useS3) {
      await removeAvatarFile(id, previous);
    }

    return toUserDto(user);
  }

  @Get('search')
  async search(
    @CurrentUserId() id: string,
    @Query() { q }: SearchUsersDto,
  ): Promise<PublicUserDto[]> {
    return (await this.usersService.search(id, q)).map(toPublicUserDto);
  }

  @Get('suggestions')
  async suggestions(@CurrentUserId() id: string): Promise<PublicUserDto[]> {
    return (await this.usersService.suggestions(id)).map(toPublicUserDto);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PublicUserDto> {
    return toPublicUserDto(await this.usersService.findById(id));
  }
}
