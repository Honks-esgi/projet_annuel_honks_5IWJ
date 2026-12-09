import type { DataSourceOptions } from 'typeorm';

type Env = Record<string, string | undefined>;

export function databaseConnectionOptions(
  env: Env,
): Pick<
  Extract<DataSourceOptions, { type: 'postgres' }>,
  'url' | 'host' | 'port' | 'username' | 'password' | 'database'
> {
  if (env.DATABASE_URL) return { url: env.DATABASE_URL };
  return {
    host: env.DB_HOST,
    port: Number(env.DB_PORT ?? 5432),
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
  };
}
