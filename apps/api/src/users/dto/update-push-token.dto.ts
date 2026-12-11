import { IsString, Matches } from 'class-validator';

export class UpdatePushTokenDto {
  @IsString()
  @Matches(/^ExponentPushToken\[.+\]$|^[a-zA-Z0-9_-]{20,}$/)
  token: string;
}
