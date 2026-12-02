import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { CurrentUserId } from '../common/decorators/current-user-id.decorator';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserDto } from './dto/user.dto';
import { User } from './user.entity';
import { UsersService } from './users.service';

type PublicUserDto = Pick<UserDto, 'id' | 'username' | 'avatarUrl' | 'status'>;

function toDto(u: User): UserDto {
  return {
    id: u.id,
    email: u.email,
    username: u.username,
    firstName: u.firstName,
    lastName: u.lastName,
    avatarUrl: u.avatarUrl,
    status: u.status,
    role: u.role,
    createdAt: u.createdAt,
  };
}

function toPublicDto(u: User): PublicUserDto {
  return {
    id: u.id,
    username: u.username,
    avatarUrl: u.avatarUrl,
    status: u.status,
  };
}

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  async getMe(@CurrentUserId() id: string): Promise<UserDto> {
    return toDto(await this.usersService.findById(id));
  }

  @Patch('me')
  async updateMe(
    @CurrentUserId() id: string,
    @Body() dto: UpdateUserDto,
  ): Promise<UserDto> {
    return toDto(await this.usersService.update(id, dto));
  }

  @Get('search')
  async search(@Query('q') q = ''): Promise<PublicUserDto[]> {
    return (await this.usersService.search(q)).map(toPublicDto);
  }

  @Get(':id')
  async findOne(@Param('id') id: string): Promise<PublicUserDto> {
    return toPublicDto(await this.usersService.findById(id));
  }
}
