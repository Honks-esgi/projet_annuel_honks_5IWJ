import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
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
