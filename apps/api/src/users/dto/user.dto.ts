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
}

export type PublicUserDto = Pick<
  UserDto,
  'id' | 'username' | 'firstName' | 'lastName' | 'avatarUrl' | 'status'
>;
