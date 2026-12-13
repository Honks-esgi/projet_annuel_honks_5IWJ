import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Min,
  MinLength,
} from 'class-validator';

export class AdminCreateGameDto {
  @IsInt()
  @Min(1)
  igdbId: number;

  @IsString()
  @MinLength(1)
  name: string;

  @IsString()
  @MinLength(1)
  slug: string;

  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'coverUrl must be a valid http(s) URL' },
  )
  coverUrl?: string | null;

  @IsArray()
  @IsString({ each: true })
  genres: string[];

  @IsArray()
  @IsString({ each: true })
  platforms: string[];

  @IsInt()
  @Min(0)
  onlineMax: number;

  @IsInt()
  @Min(0)
  offlineMax: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class AdminUpdateGameDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  slug?: string;

  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'coverUrl must be a valid http(s) URL' },
  )
  coverUrl?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  genres?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  platforms?: string[];

  @IsOptional()
  @IsInt()
  @Min(0)
  onlineMax?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  offlineMax?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
