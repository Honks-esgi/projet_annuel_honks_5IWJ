import { IsOptional, IsString, MaxLength } from 'class-validator';

export class GameFilterDto {
  @IsOptional()
  @IsString()
  @MaxLength(30)
  platform?: string;
}
