import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UserStatus } from '../user.entity';
import {
  NAME_MAX_LENGTH,
  USERNAME_MESSAGE,
  USERNAME_PATTERN,
} from './user-fields';

export class UpdateUserDto {
  @IsOptional()
  @Matches(USERNAME_PATTERN, { message: USERNAME_MESSAGE })
  username?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(NAME_MAX_LENGTH)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(NAME_MAX_LENGTH)
  lastName?: string;

  @IsOptional()
  @IsUrl(
    { protocols: ['https'], require_protocol: true, require_tld: true },
    { message: 'avatarUrl must be a valid https URL' },
  )
  @MaxLength(2048)
  avatarUrl?: string;

  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @IsOptional()
  @IsBoolean()
  notifHonks?: boolean;

  @IsOptional()
  @IsBoolean()
  notifSessions?: boolean;

  @IsOptional()
  @IsBoolean()
  notifFriendRequests?: boolean;

  @IsOptional()
  @IsBoolean()
  notifInvitations?: boolean;

  @IsOptional()
  @IsString()
  expoPushToken?: string | null;
}
