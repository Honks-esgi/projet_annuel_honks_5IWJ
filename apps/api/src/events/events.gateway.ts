import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { Repository } from 'typeorm';
import { Friendship, FriendshipStatus } from '../friends/friendship.entity';
import { User, UserStatus } from '../users/user.entity';

const userRoom = (userId: string) => `user:${userId}`;
const userIdOf = (client: Socket) => (client.data as { userId: string }).userId;

@Injectable()
@WebSocketGateway({
  cors: { origin: process.env['CORS_ORIGINS']?.split(',') ?? false },
  transports: ['websocket', 'polling'],
})
export class EventsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer() server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Friendship)
    private readonly friendships: Repository<Friendship>,
  ) {}

  // refused clients get connect_error and can refresh their token
  afterInit(server: Server) {
    server.use((client, next) => {
      this.authenticate(client).then(
        () => next(),
        () => next(new Error('unauthorized')),
      );
    });
  }

  async handleConnection(client: Socket) {
    const userId = userIdOf(client);
    await client.join(userRoom(userId));
    // a chosen AWAY status is kept
    await this.users.update(
      { id: userId, status: UserStatus.OFFLINE },
      { status: UserStatus.ONLINE },
    );
    await this.broadcastStatus(userId);
  }

  async handleDisconnect(client: Socket) {
    const userId = userIdOf(client);
    // another device is still connected
    if (this.server.sockets.adapter.rooms.get(userRoom(userId))?.size) return;
    await this.users.update(
      { id: userId, status: UserStatus.ONLINE },
      { status: UserStatus.OFFLINE },
    );
    await this.broadcastStatus(userId);
  }

  emit(userId: string, event: string, payload: unknown) {
    this.server.to(userRoom(userId)).emit(event, payload);
  }

  emitToMany(userIds: string[], event: string, payload: unknown) {
    for (const id of userIds) this.emit(id, event, payload);
  }

  disconnectUser(userId: string) {
    this.server.in(userRoom(userId)).disconnectSockets(true);
  }

  async broadcastStatus(userId: string): Promise<void> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) return;
    const friendships = await this.friendships.find({
      where: [
        { requesterId: userId, status: FriendshipStatus.ACCEPTED },
        { receiverId: userId, status: FriendshipStatus.ACCEPTED },
      ],
    });
    const friendIds = friendships.map((f) =>
      f.requesterId === userId ? f.receiverId : f.requesterId,
    );
    this.emitToMany(friendIds, 'friend:status', {
      userId,
      status: user.status,
    });
  }

  private async authenticate(client: Socket): Promise<void> {
    const token =
      (client.handshake.auth as { token?: string }).token ??
      (client.handshake.headers.authorization ?? '').replace('Bearer ', '');
    const { sub } = await this.jwtService.verifyAsync<{ sub: string }>(token, {
      secret: this.config.getOrThrow<string>('JWT_SECRET'),
    });
    const active = await this.users.exists({
      where: { id: sub, isActive: true },
    });
    if (!active) throw new Error('inactive account');
    client.data = { userId: sub };
  }
}
