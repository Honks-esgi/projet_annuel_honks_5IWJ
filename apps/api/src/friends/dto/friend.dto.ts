import { PublicUserDto } from '../../users/dto/user.dto';
import { FriendshipStatus } from '../friendship.entity';

export class FriendshipDto {
  id: string;
  requesterId: string;
  receiverId: string;
  status: FriendshipStatus;
  createdAt: Date;
}

export class FriendRequestDto extends FriendshipDto {
  requester: PublicUserDto;
}

export class FriendDto {
  friendshipId: string;
  userId: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  status: string;
}
