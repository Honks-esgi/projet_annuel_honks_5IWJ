import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUserFavoriteGame1796170000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "user_favorite_game" (
        "userId"    uuid NOT NULL,
        "igdbId"    int  NOT NULL,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_favorite_game" PRIMARY KEY ("userId", "igdbId"),
        CONSTRAINT "FK_ufg_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_ufg_game" FOREIGN KEY ("igdbId") REFERENCES "game"("igdbId") ON DELETE CASCADE
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "user_favorite_game";`);
  }
}
