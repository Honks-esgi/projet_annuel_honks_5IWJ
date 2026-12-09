import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity';
import { Honk } from './honk.entity';

export enum HonkResponse {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  DECLINED = 'DECLINED',
}

@Entity('honk_recipient')
@Unique('UQ_honk_recipient_honk_user', ['honkId', 'userId'])
@Index('IDX_honk_recipient_user', ['userId'])
export class HonkRecipient {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  honkId: string;

  @ManyToOne(() => Honk, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'honkId',
    foreignKeyConstraintName: 'FK_honk_recipient_honk',
  })
  honk?: Honk;

  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'userId',
    foreignKeyConstraintName: 'FK_honk_recipient_user',
  })
  user?: User;

  @Column({ type: 'enum', enum: HonkResponse, default: HonkResponse.PENDING })
  response: HonkResponse;

  @Column({ type: 'timestamptz', nullable: true })
  respondedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
