import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Server, Socket } from 'socket.io';
import { User, UserStatus } from '../users/user.entity';
import { Friendship, FriendshipStatus } from '../friends/friendship.entity';

@Injectable()
@WebSocketGateway({
  cors: { origin: '*' },
  transports: ['websocket', 'polling'],
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;

  private readonly logger = new Logger(EventsGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Friendship)
    private readonly friendships: Repository<Friendship>,
  ) {}

  async handleConnection(client: Socket) {
    const token =
      (client.handshake.auth as { token?: string }).token ??
      (client.handshake.headers.authorization ?? '').replace('Bearer ', '');

    if (!token) {
      client.disconnect();
      return;
    }

    try {
      const payload = this.jwtService.verify<{ sub: string }>(token, {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
      });
      await client.join(`user:${payload.sub}`);
      client.data = { userId: payload.sub };
      await this.setStatusAndNotifyFriends(payload.sub, UserStatus.ONLINE);
    } catch {
      client.disconnect();
    }
  }

  async handleDisconnect(client: Socket) {
    const userId = (client.data as { userId?: string })?.userId;
    if (!userId) return;

    // only go offline if no other socket is connected for this user
    const room = this.server.sockets.adapter.rooms.get(`user:${userId}`);
    if (!room || room.size === 0) {
      await this.setStatusAndNotifyFriends(userId, UserStatus.OFFLINE);
    }
  }

  emit(userId: string, event: string, payload: unknown) {
    this.server.to(`user:${userId}`).emit(event, payload);
  }

  emitToMany(userIds: string[], event: string, payload: unknown) {
    for (const id of userIds) {
      this.server.to(`user:${id}`).emit(event, payload);
    }
  }

  private async setStatusAndNotifyFriends(userId: string, status: UserStatus) {
    await this.users.update(userId, { status });
    const friendships = await this.friendships.find({
      where: [
        { requesterId: userId, status: FriendshipStatus.ACCEPTED },
        { receiverId: userId, status: FriendshipStatus.ACCEPTED },
      ],
    });
    const friendIds = friendships.map((f) =>
      f.requesterId === userId ? f.receiverId : f.requesterId,
    );
    this.emitToMany(friendIds, 'friend:status', { userId, status });
  }
}
