import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

export enum OAuthProvider {
  GOOGLE = 'google',
  MICROSOFT = 'microsoft',
  STEAM = 'steam',
  DISCORD = 'discord',
  TWITCH = 'twitch',
  APPLE = 'apple',
}

@Entity('user_linked_account')
@Index('UQ_linked_provider_user', ['provider', 'providerUserId'], {
  unique: true,
})
@Index('UQ_linked_user_provider', ['userId', 'provider'], { unique: true })
export class UserLinkedAccount {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_linked_account_user')
  @Column('uuid')
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'varchar', length: 32 })
  provider: OAuthProvider;

  @Column({ type: 'varchar', length: 255 })
  providerUserId: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  displayName: string | null;

  @Column({ type: 'text', nullable: true })
  avatarUrl: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
