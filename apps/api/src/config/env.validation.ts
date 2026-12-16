import { plainToInstance, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateIf,
  validateSync,
} from 'class-validator';

export class EnvironmentVariables {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: 'development' | 'test' | 'production' = 'development';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @IsOptional()
  @IsString()
  CORS_ORIGINS?: string;

  @IsOptional()
  @IsString()
  API_BASE_URL?: string;

  @ValidateIf((env: EnvironmentVariables) => !env.DB_HOST)
  @IsString()
  DATABASE_URL?: string;

  @ValidateIf((env: EnvironmentVariables) => !env.DATABASE_URL)
  @IsString()
  DB_HOST?: string;

  @ValidateIf((env: EnvironmentVariables) => !env.DATABASE_URL)
  @IsString()
  DB_PASSWORD?: string;

  @IsString()
  @MinLength(16)
  JWT_SECRET!: string;

  @IsString()
  JWT_EXPIRES_IN: string = '15m';

  @IsString()
  @MinLength(16)
  JWT_REFRESH_SECRET!: string;

  @IsString()
  JWT_REFRESH_EXPIRES_IN: string = '7d';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  THROTTLE_AUTH_LIMIT: number = 5;

  @Type(() => Number)
  @IsInt()
  @Min(1000)
  THROTTLE_AUTH_TTL_MS: number = 60_000;

  @IsOptional()
  @IsString()
  TRUST_PROXY?: string;

  @IsOptional()
  @IsString()
  GARAGE_ENDPOINT?: string;

  @IsOptional()
  @IsString()
  GARAGE_ACCESS_KEY?: string;

  @IsOptional()
  @IsString()
  GARAGE_SECRET_KEY?: string;

  @IsOptional()
  @IsString()
  GARAGE_BUCKET?: string;

  @IsOptional()
  @IsString()
  GARAGE_PUBLIC_URL?: string;

  @IsOptional()
  @IsString()
  RESEND_API_KEY?: string;

  @IsOptional()
  @IsString()
  MAIL_FROM?: string;

  @IsOptional()
  @IsString()
  APP_LATEST_VERSION?: string;

  @IsOptional()
  @IsString()
  APP_FORCE_UPDATE?: string;

  @IsOptional()
  @IsString()
  APP_UPDATE_URL?: string;

  @IsOptional()
  @IsString()
  SENTRY_DSN?: string;
}

export function validateEnv(config: Record<string, unknown>) {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors
      .map(
        (e) =>
          `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`,
      )
      .join('\n  - ');
    throw new Error(`Invalid environment configuration:\n  - ${details}`);
  }
  if (
    validated.NODE_ENV === 'production' &&
    (validated.JWT_SECRET.length < 32 ||
      validated.JWT_REFRESH_SECRET.length < 32)
  ) {
    throw new Error('JWT secrets must be at least 32 characters in production');
  }
  if (validated.JWT_SECRET === validated.JWT_REFRESH_SECRET) {
    throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be different');
  }
  return validated;
}
