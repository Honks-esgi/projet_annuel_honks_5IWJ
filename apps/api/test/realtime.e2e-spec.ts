import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AddressInfo, Server } from 'node:net';
import { io, Socket } from 'socket.io-client';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import {
  Account,
  befriend,
  createTestApp,
  PASSWORD,
  registerUser,
  useTestEnv,
} from './e2e-utils';

useTestEnv();

const VALORANT = 114288;

describe('Realtime gateway (e2e, PostgreSQL)', () => {
  let app: INestApplication<App>;
  let url: string;
  let alice: Account;
  let bob: Account;
  let chloe: Account;
  const sockets: Socket[] = [];

  const http = () => request(app.getHttpServer());
  const connect = (token?: string) =>
    new Promise<Socket>((resolve, reject) => {
      const socket = io(url, {
        auth: { token },
        transports: ['websocket'],
        reconnection: false,
      });
      sockets.push(socket);
      socket.on('connect', () => resolve(socket));
      socket.on('connect_error', reject);
    });
  const next = <T>(socket: Socket, event: string) =>
    new Promise<T>((resolve) => socket.once(event, resolve));
  // late events of a previous test are ignored
  const nextStatus = (socket: Socket, userId: string, status: string) =>
    new Promise<void>((resolve) => {
      socket.on('friend:status', (e: { userId: string; status: string }) => {
        if (e.userId === userId && e.status === status) resolve();
      });
    });
  const honk = async (from: Account, to: Account[]) =>
    (
      (
        await http()
          .post('/api/v1/honks')
          .auth(from.token, { type: 'bearer' })
          .send({ gameId: VALORANT, recipientIds: to.map((t) => t.id) })
          .expect(201)
      ).body as { id: string }
    ).id;
  const accept = (who: Account, honkId: string) =>
    http()
      .patch(`/api/v1/honks/${honkId}/respond`)
      .auth(who.token, { type: 'bearer' })
      .send({ action: 'accept' })
      .expect(200);
  const statusOf = async (who: Account) =>
    (
      (
        await http()
          .get('/api/v1/users/me')
          .auth(who.token, { type: 'bearer' })
          .expect(200)
      ).body as { status: string }
    ).status;

  beforeAll(async () => {
    app = await createTestApp();
    await app.listen(0);
    const server = app.getHttpServer() as unknown as Server;
    const { port } = server.address() as AddressInfo;
    url = `http://127.0.0.1:${port}`;
    alice = await registerUser(app, 'alice');
    bob = await registerUser(app, 'bob');
    chloe = await registerUser(app, 'chloe');
    await befriend(app, alice, bob);
    await befriend(app, alice, chloe);
  });

  afterEach(() => {
    sockets.splice(0).forEach((s) => s.disconnect());
  });

  afterAll(async () => {
    await app.close();
  });

  it('refuses missing, forged and expired tokens with an explicit error', async () => {
    const expired = new JwtService().sign(
      { sub: bob.id },
      { secret: process.env.JWT_SECRET, expiresIn: -5 },
    );
    for (const token of [undefined, 'forged', expired]) {
      await expect(connect(token)).rejects.toThrow('unauthorized');
    }
  });

  it('refuses a deactivated account', async () => {
    const ds = app.get(DataSource);
    await ds.query('UPDATE "user" SET "isActive" = false WHERE id = $1', [
      chloe.id,
    ]);
    await expect(connect(chloe.token)).rejects.toThrow('unauthorized');
    await ds.query('UPDATE "user" SET "isActive" = true WHERE id = $1', [
      chloe.id,
    ]);
  });

  it('sends the honk to its recipients only, then the answer to the creator', async () => {
    const [a, b, c] = await Promise.all(
      [alice, bob, chloe].map((u) => connect(u.token)),
    );
    const leaked = jest.fn();
    c.on('honk:received', leaked);
    const received = next<{ id: string }>(b, 'honk:received');
    const id = await honk(alice, [bob]);
    expect((await received).id).toBe(id);

    const responded = next<{ id: string }>(a, 'honk:responded');
    const updated = next<{ joinedUserId: string }>(a, 'session:updated');
    await accept(bob, id);
    expect((await responded).id).toBe(id);
    expect((await updated).joinedUserId).toBe(bob.id);
    expect(leaked).not.toHaveBeenCalled();
  });

  it('tells the recipients and the players when a honk is cancelled', async () => {
    const id = await honk(alice, [bob, chloe]);
    await accept(bob, id);
    const [b, c] = await Promise.all([bob, chloe].map((u) => connect(u.token)));
    const cancelled = next<{ honkId: string }>(c, 'honk:cancelled');
    const ended = next<{ sessionId: string }>(b, 'session:ended');
    await http()
      .delete(`/api/v1/honks/${id}`)
      .auth(alice.token, { type: 'bearer' })
      .expect(204);
    expect((await cancelled).honkId).toBe(id);
    expect((await ended).sessionId).toBeDefined();
  });

  it('keeps a chosen AWAY status and broadcasts manual changes', async () => {
    const a = await connect(alice.token);
    const online = nextStatus(a, bob.id, 'ONLINE');
    const phone = await connect(bob.token);
    await online;

    const away = nextStatus(a, bob.id, 'AWAY');
    await http()
      .patch('/api/v1/users/me')
      .auth(bob.token, { type: 'bearer' })
      .send({ status: 'AWAY' })
      .expect(200);
    await away;

    phone.disconnect();
    const again = nextStatus(a, bob.id, 'AWAY');
    await connect(bob.token);
    await again;
    expect(await statusOf(bob)).toBe('AWAY');
  });

  it('deleting an account requires the password and ends its sessions', async () => {
    const id = await honk(alice, [bob]);
    await accept(bob, id);
    const [a, b] = await Promise.all([alice, bob].map((u) => connect(u.token)));

    const remove = (password?: string) =>
      http()
        .delete('/api/v1/users/me')
        .auth(alice.token, { type: 'bearer' })
        .send(password ? { password } : {});
    await remove().expect(400);
    await remove('Wrong-Password-1!').expect(400);

    const ended = next<{ sessionId: string }>(b, 'session:ended');
    const closed = next<string>(a, 'disconnect');
    await remove(PASSWORD).expect(204);
    expect((await ended).sessionId).toBeDefined();
    await closed;
    await http()
      .get('/api/v1/users/me')
      .auth(alice.token, { type: 'bearer' })
      .expect(401);
  });
});
