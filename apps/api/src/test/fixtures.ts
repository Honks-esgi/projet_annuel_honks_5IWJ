import { User, UserRole, UserStatus } from '../users/user.entity';

export const UID1 = '11111111-1111-4111-8111-111111111111';
export const UID2 = '22222222-2222-4222-8222-222222222222';
export const UID3 = '33333333-3333-4333-8333-333333333333';

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: UID1,
    email: 'alice@example.com',
    username: 'alice',
    firstName: 'Alice',
    lastName: 'Liddell',
    birthDate: null,
    expoPushToken: null,
    avatarUrl: null,
    status: UserStatus.ONLINE,
    role: UserRole.USER,
    password: '$2b$12$hash',
    refreshTokenHash: null,
    isActive: true,
    emailVerified: false,
    emailOtp: null,
    emailOtpExpiresAt: null,
    notifHonks: true,
    notifSessions: true,
    notifFriendRequests: true,
    notifInvitations: true,
    lastLoginAt: null,
    passwordChangedAt: null,
    failedLoginAttempts: 0,
    lockedUntil: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}
