import { Entity, PrimaryColumn, CreateDateColumn } from 'typeorm';

@Entity('flock_member')
export class FlockMember {
  @PrimaryColumn({ type: 'uuid' })
  flockId: string;

  @PrimaryColumn({ type: 'uuid' })
  userId: string;

  @CreateDateColumn({ type: 'timestamptz' })
  addedAt: Date;
}
