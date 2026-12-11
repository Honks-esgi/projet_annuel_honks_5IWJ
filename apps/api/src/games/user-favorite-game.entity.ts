import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('user_favorite_game')
export class UserFavoriteGame {
  @PrimaryColumn({ type: 'uuid' })
  userId: string;

  @PrimaryColumn({ type: 'int' })
  igdbId: number;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  createdAt: Date;
}
