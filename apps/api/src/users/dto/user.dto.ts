import { UserRole, UserStatus } from '../user.entity';

export class UserDto {
  id: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  status: UserStatus;
  role: UserRole;
  createdAt: Date;
  birthDate: string | null;
  notifHonks: boolean;
  notifSessions: boolean;
  notifFriendRequests: boolean;
  notifInvitations: boolean;
  emailVerified: boolean;
  passwordChangedAt: Date | null;
  passwordExpired: boolean;
}

export type PublicUserDto = Pick<
  UserDto,
  'id' | 'username' | 'firstName' | 'lastName' | 'avatarUrl' | 'status'
>;
