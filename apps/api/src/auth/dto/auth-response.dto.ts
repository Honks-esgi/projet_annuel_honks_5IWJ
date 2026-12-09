import { UserDto } from '../../users/dto/user.dto';

export class TokensDto {
  access_token: string;
  refresh_token: string;
}

export class AuthResponseDto extends TokensDto {
  user: UserDto;
}
