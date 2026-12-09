import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const MAX_RECIPIENTS = 50;

export class CreateHonkDto {
  @IsInt()
  @IsPositive()
  gameId!: number;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(MAX_RECIPIENTS)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  recipientIds!: string[];

  @IsOptional()
  @IsString()
  @MaxLength(280)
  message?: string;

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(24 * 60)
  expiresInMinutes?: number;
}
