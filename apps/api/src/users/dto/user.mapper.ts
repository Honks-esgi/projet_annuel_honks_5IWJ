import { User } from '../user.entity';
import { PublicUserDto, UserDto } from './user.dto';

// whitelist no secrets
export function toUserDto(u: User): UserDto {
  return {
    id: u.id,
    email: u.email,
    username: u.username,
    firstName: u.firstName,
    lastName: u.lastName,
    avatarUrl: u.avatarUrl,
    status: u.status,
    role: u.role,
    createdAt: u.createdAt,
    birthDate: u.birthDate,
    notifHonks: u.notifHonks,
    notifSessions: u.notifSessions,
    notifFriendRequests: u.notifFriendRequests,
    notifInvitations: u.notifInvitations,
    emailVerified: u.emailVerified,
  };
}

export function toPublicUserDto(u: User): PublicUserDto {
  return {
    id: u.id,
    username: u.username,
    firstName: u.firstName,
    lastName: u.lastName,
    avatarUrl: u.avatarUrl,
    status: u.status,
  };
}
