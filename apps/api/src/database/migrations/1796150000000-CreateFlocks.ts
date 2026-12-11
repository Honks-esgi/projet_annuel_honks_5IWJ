import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFlocks1796150000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "flock" (
        "id"        uuid NOT NULL DEFAULT gen_random_uuid(),
        "name"      varchar(50) NOT NULL,
        "ownerId"   uuid NOT NULL,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_flock" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_flock_owner" ON "flock" ("ownerId");

      CREATE TABLE "flock_member" (
        "flockId" uuid NOT NULL,
        "userId"  uuid NOT NULL,
        "addedAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_flock_member" PRIMARY KEY ("flockId", "userId")
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS "flock_member";
      DROP TABLE IF EXISTS "flock";
    `);
  }
}
