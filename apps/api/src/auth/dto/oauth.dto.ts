import { IsOptional, IsString, MinLength } from 'class-validator';

export class OAuthExchangeDto {
  @IsString()
  @MinLength(10)
  code: string;
}

export class OAuthLinkUrlDto {
  @IsOptional()
  @IsString()
  redirectUri?: string;
}
