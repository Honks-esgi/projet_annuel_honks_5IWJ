import { FriendshipStatus } from '../friendship.entity';

export class FriendshipDto {
  id: string;
  requesterId: string;
  receiverId: string;
  status: FriendshipStatus;
  createdAt: Date;
}

export class FriendDto {
  friendshipId: string;
  userId: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
}
