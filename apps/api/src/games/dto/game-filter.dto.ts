import { IsOptional, IsString } from 'class-validator';

export class GameFilterDto {
  @IsOptional()
  @IsString()
  platform?: string;
}
