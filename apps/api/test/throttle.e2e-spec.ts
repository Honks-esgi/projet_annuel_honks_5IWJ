import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, useTestEnv } from './e2e-utils';

useTestEnv({ THROTTLE_AUTH_LIMIT: '3' });

describe('Auth rate limiting (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers 429 once the login limit is reached', async () => {
    const attempt = () =>
      request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ username: 'nobody', password: 'Wrong-Password-1!' });
    for (let i = 0; i < 3; i++) await attempt().expect(401);
    await attempt().expect(429);
  });

  it('does not limit the rest of the API', async () => {
    for (let i = 0; i < 10; i++) {
      await request(app.getHttpServer()).get('/health').expect(200);
    }
  });
});
