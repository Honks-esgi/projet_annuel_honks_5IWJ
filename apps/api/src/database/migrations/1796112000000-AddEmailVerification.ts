import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmailVerification1796112000000 implements MigrationInterface {
  name = 'AddEmailVerification1796112000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user" ADD "emailVerified" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD "emailOtp" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD "emailOtpExpiresAt" TIMESTAMP WITH TIME ZONE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user" DROP COLUMN "emailOtpExpiresAt"`,
    );
    await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "emailOtp"`);
    await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "emailVerified"`);
  }
}
