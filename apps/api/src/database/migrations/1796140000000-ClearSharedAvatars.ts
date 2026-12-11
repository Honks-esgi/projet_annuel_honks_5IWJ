import { MigrationInterface, QueryRunner } from 'typeorm';

// these rows pointed to one file shared by every user
export class ClearSharedAvatars1796140000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "user" SET "avatarUrl" = NULL WHERE "avatarUrl" LIKE '%/uploads/avatars/unknown.%'`,
    );
  }

  public async down(): Promise<void> {
    // nothing to restore
  }
}
