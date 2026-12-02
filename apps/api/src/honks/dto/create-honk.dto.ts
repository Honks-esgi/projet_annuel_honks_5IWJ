import { IsArray, IsInt, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateHonkDto {
  @IsInt()
  gameId: number;

  @IsArray()
  @IsUUID('4', { each: true })
  recipientIds: string[];

  @IsOptional()
  @IsString()
  message?: string;
}
