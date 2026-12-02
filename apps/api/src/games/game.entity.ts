import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('game')
export class Game {
  @PrimaryColumn({ type: 'int' })
  igdbId: number;

  @Column()
  name: string;

  @Column({ unique: true })
  slug: string;

  @Column({ type: 'text', nullable: true })
  coverUrl: string | null;

  @Column('simple-array')
  genres: string[];

  @Column('simple-array')
  platforms: string[];

  @Column({ default: 0 })
  onlineMax: number;

  @Column({ default: 0 })
  offlineMax: number;

  @Column({ default: true })
  active: boolean;

  @Column({ type: 'timestamptz' })
  updatedAt: Date;
}
