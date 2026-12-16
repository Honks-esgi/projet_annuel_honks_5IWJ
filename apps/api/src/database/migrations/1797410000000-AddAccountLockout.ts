import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAccountLockout1797410000000 implements MigrationInterface {
  name = 'AddAccountLockout1797410000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user" ADD "failedLoginAttempts" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD "lockedUntil" TIMESTAMP WITH TIME ZONE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "lockedUntil"`);
    await queryRunner.query(
      `ALTER TABLE "user" DROP COLUMN "failedLoginAttempts"`,
    );
  }
}
