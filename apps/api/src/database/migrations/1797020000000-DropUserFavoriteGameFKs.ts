import { MigrationInterface, QueryRunner } from 'typeorm';

export class DropUserFavoriteGameFKs1797020000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user_favorite_game" DROP CONSTRAINT IF EXISTS "FK_ufg_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_favorite_game" DROP CONSTRAINT IF EXISTS "FK_ufg_game"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user_favorite_game" ADD CONSTRAINT "FK_ufg_game" FOREIGN KEY ("igdbId") REFERENCES "game"("igdbId") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_favorite_game" ADD CONSTRAINT "FK_ufg_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE`,
    );
  }
}
