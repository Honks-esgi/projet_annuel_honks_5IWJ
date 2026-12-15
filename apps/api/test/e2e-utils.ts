import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { configureApp } from '../src/app.setup';

// disposable database required
export function useTestEnv(overrides: Record<string, string> = {}): void {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      'TEST_DATABASE_URL is required for e2e tests (see docs/UTILISATION.md)',
    );
  }
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: url,
    JWT_SECRET: 'e2e-access-secret-0123456789abcdef',
    JWT_REFRESH_SECRET: 'e2e-refresh-secret-0123456789abcdef',
    JWT_EXPIRES_IN: '15m',
    JWT_REFRESH_EXPIRES_IN: '7d',
    THROTTLE_AUTH_LIMIT: '1000',
    OTEL_EXPORTER_OTLP_ENDPOINT: '',
    LOKI_URL: '',
    RESEND_API_KEY: '',
    ...overrides,
  });
}

export async function createTestApp(): Promise<INestApplication<App>> {
  // after env setup
  const { AppModule } = await import('../src/app.module.js');
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({
    logger: ['error'],
  });
  configureApp(app);
  await app.init();

  const ds = app.get(DataSource);
  await ds.query(
    'TRUNCATE "session_participant", "session", "honk_recipient", "honk", "friendship", "user" CASCADE',
  );
  return app;
}

export const PASSWORD = 'Str0ng-Password!';

export type Account = { id: string; token: string; refresh: string };

export async function registerUser(
  app: INestApplication<App>,
  username: string,
): Promise<Account> {
  const res = await request(app.getHttpServer())
    .post('/api/v1/auth/register')
    .send({
      email: `${username}@e2e.honks.fr`,
      username,
      firstName: username,
      lastName: 'E2E',
      password: PASSWORD,
    })
    .expect(201);
  const body = res.body as {
    user: { id: string };
    access_token: string;
    refresh_token: string;
  };
  return {
    id: body.user.id,
    token: body.access_token,
    refresh: body.refresh_token,
  };
}

export async function befriend(
  app: INestApplication<App>,
  a: Account,
  b: Account,
): Promise<void> {
  const server = app.getHttpServer();
  const req = await request(server)
    .post('/api/v1/friends/requests')
    .auth(a.token, { type: 'bearer' })
    .send({ targetUserId: b.id })
    .expect(201);
  await request(server)
    .patch(`/api/v1/friends/requests/${(req.body as { id: string }).id}`)
    .auth(b.token, { type: 'bearer' })
    .send({ action: 'accept' })
    .expect(200);
}
