import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUserLinkedAccounts1797200000000 implements MigrationInterface {
  name = 'CreateUserLinkedAccounts1797200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user" ALTER COLUMN "password" DROP NOT NULL`,
    );
    await queryRunner.query(`
      CREATE TABLE "user_linked_account" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "provider" varchar(32) NOT NULL,
        "providerUserId" varchar(255) NOT NULL,
        "displayName" varchar(255),
        "avatarUrl" text,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_linked_account" PRIMARY KEY ("id"),
        CONSTRAINT "FK_87867833bf5d5a3b18b3bebcd2f" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      );
      CREATE INDEX "IDX_linked_account_user" ON "user_linked_account" ("userId");
      CREATE UNIQUE INDEX "UQ_linked_provider_user" ON "user_linked_account" ("provider", "providerUserId");
      CREATE UNIQUE INDEX "UQ_linked_user_provider" ON "user_linked_account" ("userId", "provider");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "user_linked_account"`);
    await queryRunner.query(
      `ALTER TABLE "user" ALTER COLUMN "password" SET NOT NULL`,
    );
  }
}
