import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateGames1796110458888 implements MigrationInterface {
  name = 'CreateGames1796110458888';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "game" ("igdbId" integer NOT NULL, "name" character varying NOT NULL, "slug" character varying NOT NULL, "coverUrl" text, "genres" text NOT NULL, "platforms" text NOT NULL, "onlineMax" integer NOT NULL DEFAULT '0', "offlineMax" integer NOT NULL DEFAULT '0', "active" boolean NOT NULL DEFAULT true, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_b9af94cf126ec9f9b2e3523736a" UNIQUE ("slug"), CONSTRAINT "PK_94e25958a90cc254c851937960e" PRIMARY KEY ("igdbId"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "game"`);
  }
}
