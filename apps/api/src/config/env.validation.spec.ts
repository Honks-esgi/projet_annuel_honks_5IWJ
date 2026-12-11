import { validateEnv } from './env.validation';

const db = { DATABASE_URL: 'postgresql://u:p@localhost:5432/db' };
const secrets = {
  JWT_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
};
const base = { ...db, ...secrets };

describe('validateEnv', () => {
  it('applies defaults and converts numbers', () => {
    const env = validateEnv({ ...base, PORT: '4000' });
    expect(env.PORT).toBe(4000);
    expect(env.JWT_EXPIRES_IN).toBe('15m');
    expect(env.THROTTLE_AUTH_LIMIT).toBe(5);
  });

  it('accepts discrete DB_* variables instead of DATABASE_URL', () => {
    const rest = secrets;
    expect(() =>
      validateEnv({ ...rest, DB_HOST: 'db', DB_PASSWORD: 'x' }),
    ).not.toThrow();
  });

  it('fails when no database is configured', () => {
    const rest = secrets;
    expect(() => validateEnv(rest)).toThrow(/DATABASE_URL|DB_HOST/);
  });

  it('refuses identical access and refresh secrets', () => {
    expect(() =>
      validateEnv({ ...base, JWT_REFRESH_SECRET: base.JWT_SECRET }),
    ).toThrow(/must be different/);
  });

  it('requires 32+ character secrets in production', () => {
    expect(() =>
      validateEnv({
        ...base,
        NODE_ENV: 'production',
        JWT_SECRET: 'x'.repeat(20),
      }),
    ).toThrow(/at least 32/);
  });
});
