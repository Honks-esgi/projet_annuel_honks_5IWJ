import { readdir, rm, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import sharp from 'sharp';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  Account,
  befriend,
  createTestApp,
  PASSWORD,
  registerUser,
  useTestEnv,
} from './e2e-utils';

useTestEnv();

type HonkBody = {
  id: string;
  status: string;
  recipients: { userId: string; response: string }[];
};
type SessionBody = {
  id: string;
  honkId: string;
  participants: { userId: string; role: string }[];
};

describe('Honks API (e2e, PostgreSQL)', () => {
  let app: INestApplication<App>;
  let alice: Account;
  let bob: Account;
  let chloe: Account;
  let dave: Account;
  const VALORANT = 114288;

  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    alice = await registerUser(app, 'alice');
    bob = await registerUser(app, 'bob');
    chloe = await registerUser(app, 'chloe');
    dave = await registerUser(app, 'dave');
    await befriend(app, alice, bob);
    await befriend(app, alice, chloe);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('infrastructure endpoints', () => {
    it('GET /health checks the database', async () => {
      const res = await http().get('/health').expect(200);
      expect(res.body).toMatchObject({
        status: 'ok',
        info: { database: { status: 'up' } },
      });
    });

    it('GET /metrics is served outside the public /api prefix', async () => {
      const res = await http().get('/metrics').expect(200);
      expect(res.text).toContain('http_requests_total');
      await http().get('/api/v1/metrics').expect(404);
    });
  });

  describe('authentication & security', () => {
    it('rejects a password that breaks the CNIL policy', async () => {
      await http()
        .post('/api/v1/auth/register')
        .send({
          email: 'weak@e2e.honks.fr',
          username: 'weak',
          firstName: 'W',
          lastName: 'K',
          password: 'password123',
        })
        .expect(400);
    });

    it('returns 409 on a duplicate email (not 500)', async () => {
      await http()
        .post('/api/v1/auth/register')
        .send({
          email: 'ALICE@e2e.honks.fr',
          username: 'alice2',
          firstName: 'A',
          lastName: 'B',
          password: PASSWORD,
        })
        .expect(409);
    });

    it('login never exposes the password hash', async () => {
      const res = await http()
        .post('/api/v1/auth/login')
        .send({ email: 'alice@e2e.honks.fr', password: PASSWORD })
        .expect(200);
      const body = res.body as { user: Record<string, unknown> };
      expect(body.user.username).toBe('alice');
      expect(body.user).not.toHaveProperty('password');
      expect(body.user).not.toHaveProperty('refreshTokenHash');
      expect(JSON.stringify(res.body)).not.toMatch(/\$2[aby]\$/);
      alice.token = (res.body as { access_token: string }).access_token;
      alice.refresh = (res.body as { refresh_token: string }).refresh_token;
    });

    it('wrong credentials give a generic 401', async () => {
      const res = await http()
        .post('/api/v1/auth/login')
        .send({ email: 'alice@e2e.honks.fr', password: 'Wrong-Password-1!' })
        .expect(401);
      expect((res.body as { message: string }).message).toBe(
        'Invalid credentials',
      );
    });

    it('protected routes require a token', async () => {
      await http().get('/api/v1/users/me').expect(401);
    });

    it('blocks mass assignment of the role', async () => {
      await http()
        .patch('/api/v1/users/me')
        .auth(alice.token, { type: 'bearer' })
        .send({ role: 'ADMIN' })
        .expect(400);
    });

    it('rejects malformed ids with 400', async () => {
      await http()
        .get('/api/v1/users/not-a-uuid')
        .auth(alice.token, { type: 'bearer' })
        .expect(400);
    });

    it('refresh rotates tokens and the old one becomes invalid', async () => {
      const res = await http()
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: alice.refresh })
        .expect(200);
      await http()
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: alice.refresh })
        .expect(401);
      alice.refresh = (res.body as { refresh_token: string }).refresh_token;
      alice.token = (res.body as { access_token: string }).access_token;
    });

    it('refresh still works after a username change', async () => {
      await http()
        .patch('/api/v1/users/me')
        .auth(bob.token, { type: 'bearer' })
        .send({ username: 'bobby' })
        .expect(200);
      await http()
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: bob.refresh })
        .expect(200);
    });

    it('changing the password keeps the device signed in', async () => {
      const newPassword = 'An0ther-Password!';
      const res = await http()
        .post('/api/v1/users/me/password')
        .auth(dave.token, { type: 'bearer' })
        .send({ currentPassword: PASSWORD, newPassword })
        .expect(200);
      const tokens = res.body as { refresh_token: string };
      await http()
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: dave.refresh })
        .expect(401);
      await http()
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: tokens.refresh_token })
        .expect(200);
      await http()
        .post('/api/v1/auth/login')
        .send({ email: 'dave@e2e.honks.fr', password: newPassword })
        .expect(200);
    });

    it('search requires a query and never returns the requester', async () => {
      await http()
        .get('/api/v1/users/search')
        .auth(alice.token, { type: 'bearer' })
        .expect(400);
      const res = await http()
        .get('/api/v1/users/search')
        .query({ q: 'al' })
        .auth(chloe.token, { type: 'bearer' })
        .expect(200);
      const users = res.body as { id: string; email?: string }[];
      expect(users.map((u) => u.id)).toContain(alice.id);
      expect(users.map((u) => u.id)).not.toContain(chloe.id);
      expect(users[0]).not.toHaveProperty('email');
    });
  });

  describe('avatars', () => {
    const avatarDir = join(process.cwd(), 'uploads', 'avatars');
    let tinyJpeg: Buffer;

    beforeAll(async () => {
      tinyJpeg = await sharp({
        create: {
          width: 1,
          height: 1,
          channels: 3,
          background: { r: 255, g: 0, b: 0 },
        },
      })
        .jpeg()
        .toBuffer();
    });

    const upload = async (account: Account) => {
      const res = await http()
        .post('/api/v1/users/me/avatar')
        .auth(account.token, { type: 'bearer' })
        .attach('avatar', tinyJpeg, {
          filename: 'avatar.jpg',
          contentType: 'image/jpeg',
        })
        .expect(201);
      return (res.body as { avatarUrl: string }).avatarUrl;
    };

    const fileExists = async (url: string) => {
      await stat(join(avatarDir, basename(url)));
    };
    const fileMissing = async (url: string) => {
      await expect(stat(join(avatarDir, basename(url)))).rejects.toThrow(
        'ENOENT',
      );
    };

    afterAll(async () => {
      const files = await readdir(avatarDir);
      await Promise.all(
        files
          .filter((f) => f.startsWith(alice.id) || f.startsWith(bob.id))
          .map((f) => rm(join(avatarDir, f))),
      );
    });

    it('two users never share the same file', async () => {
      const aliceUrl = await upload(alice);
      const bobUrl = await upload(bob);
      expect(aliceUrl).not.toBe(bobUrl);
      await fileExists(aliceUrl);
      await fileExists(bobUrl);
    });

    it('a new photo gets a new url and removes the old file', async () => {
      const first = await upload(alice);
      const second = await upload(alice);
      expect(second).not.toBe(first);
      await fileExists(second);
      await fileMissing(first);
    });
  });

  describe('Honk → Honk back → session', () => {
    let honkId: string;

    it('cannot honk someone who is not a friend', async () => {
      await http()
        .post('/api/v1/honks')
        .auth(alice.token, { type: 'bearer' })
        .send({ gameId: VALORANT, recipientIds: [dave.id] })
        .expect(403);
    });

    it('creates a honk for two friends', async () => {
      const res = await http()
        .post('/api/v1/honks')
        .auth(alice.token, { type: 'bearer' })
        .send({
          gameId: VALORANT,
          recipientIds: [bob.id, chloe.id],
          message: 'Ranked ce soir ?',
          expiresInMinutes: 30,
        })
        .expect(201);
      const honk = res.body as HonkBody;
      honkId = honk.id;
      expect(honk.recipients).toHaveLength(2);
    });

    it('a non recipient cannot answer', async () => {
      await http()
        .patch(`/api/v1/honks/${honkId}/respond`)
        .auth(dave.token, { type: 'bearer' })
        .send({ action: 'accept' })
        .expect(403);
    });

    it('two simultaneous "Honk back" end up in ONE session with everybody', async () => {
      const [r1, r2] = await Promise.all([
        http()
          .patch(`/api/v1/honks/${honkId}/respond`)
          .auth(bob.token, { type: 'bearer' })
          .send({ action: 'accept' }),
        http()
          .patch(`/api/v1/honks/${honkId}/respond`)
          .auth(chloe.token, { type: 'bearer' })
          .send({ action: 'accept' }),
      ]);
      expect([r1.status, r2.status]).toEqual([200, 200]);

      const res = await http()
        .get('/api/v1/sessions')
        .auth(alice.token, { type: 'bearer' })
        .expect(200);
      const sessions = (res.body as SessionBody[]).filter(
        (s) => s.honkId === honkId,
      );
      expect(sessions).toHaveLength(1);
      expect(sessions[0].participants.map((p) => p.userId).sort()).toEqual(
        [alice.id, bob.id, chloe.id].sort(),
      );
    });

    it('cannot answer twice', async () => {
      await http()
        .patch(`/api/v1/honks/${honkId}/respond`)
        .auth(bob.token, { type: 'bearer' })
        .send({ action: 'decline' })
        .expect(400);
    });

    it('a member who leaves disappears from the session', async () => {
      const list = await http()
        .get('/api/v1/sessions')
        .auth(chloe.token, { type: 'bearer' })
        .expect(200);
      const session = (list.body as SessionBody[])[0];
      await http()
        .delete(`/api/v1/sessions/${session.id}/leave`)
        .auth(chloe.token, { type: 'bearer' })
        .expect(204);
      const after = await http()
        .get('/api/v1/sessions')
        .auth(alice.token, { type: 'bearer' })
        .expect(200);
      expect(
        (after.body as SessionBody[])[0].participants.map((p) => p.userId),
      ).not.toContain(chloe.id);
    });

    it('cancelling the honk ends its session', async () => {
      await http()
        .delete(`/api/v1/honks/${honkId}`)
        .auth(alice.token, { type: 'bearer' })
        .expect(204);
      const res = await http()
        .get('/api/v1/sessions')
        .auth(bob.token, { type: 'bearer' })
        .expect(200);
      expect(res.body).toEqual([]);
      const received = await http()
        .get('/api/v1/honks/received')
        .auth(bob.token, { type: 'bearer' })
        .expect(200);
      expect((received.body as HonkBody[])[0].status).toBe('CANCELLED');
    });
  });
});
