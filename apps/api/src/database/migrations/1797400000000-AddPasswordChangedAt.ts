import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPasswordChangedAt1797400000000 implements MigrationInterface {
  name = 'AddPasswordChangedAt1797400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user" ADD "passwordChangedAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `UPDATE "user" SET "passwordChangedAt" = "createdAt" WHERE "passwordChangedAt" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user" DROP COLUMN "passwordChangedAt"`,
    );
  }
}
