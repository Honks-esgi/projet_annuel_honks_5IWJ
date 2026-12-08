import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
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
  @IsString()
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
  @IsString()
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
