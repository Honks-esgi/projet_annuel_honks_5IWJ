import {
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
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import { ChangePasswordDto } from './dto/change-password.dto';
import { SearchUsersDto } from './dto/search-users.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PublicUserDto, UserDto } from './dto/user.dto';
import { toPublicUserDto, toUserDto } from './dto/user.mapper';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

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
