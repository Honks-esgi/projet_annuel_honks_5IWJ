import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum UserStatus {
  ONLINE = 'ONLINE',
  AWAY = 'AWAY',
  OFFLINE = 'OFFLINE',
}

export enum UserRole {
  ADMIN = 'ADMIN',
  USER = 'USER',
}

@Entity('user')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column({ unique: true })
  username: string;

  @Column()
  firstName: string;

  @Column()
  lastName: string;

  @Column({ type: 'date', nullable: true })
  birthDate: string | null;

  @Column({ type: 'text', nullable: true })
  avatarUrl: string | null;

  @Column({ type: 'enum', enum: UserStatus, default: UserStatus.OFFLINE })
  status: UserStatus;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.USER })
  role: UserRole;

  @Exclude()
  @Column({ type: 'varchar', nullable: true, select: false })
  password: string | null;

  @Exclude()
  @Column({ type: 'varchar', nullable: true, select: false })
  refreshTokenHash: string | null;

  @Column({ default: true })
  isActive: boolean;

  @Column({ default: true })
  notifHonks: boolean;

  @Column({ default: true })
  notifSessions: boolean;

  @Column({ default: true })
  notifFriendRequests: boolean;

  @Column({ default: true })
  notifInvitations: boolean;

  @Column({ type: 'text', nullable: true, select: false })
  expoPushToken: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastLoginAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  passwordChangedAt: Date | null;

  @Exclude()
  @Column({ default: 0, select: false })
  failedLoginAttempts: number;

  @Exclude()
  @Column({ type: 'timestamptz', nullable: true, select: false })
  lockedUntil: Date | null;

  @Column({ default: false })
  emailVerified: boolean;

  @Exclude()
  @Column({ type: 'varchar', nullable: true, select: false })
  emailOtp: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  emailOtpExpiresAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
