import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNotifPreferences1796130000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user"
        ADD COLUMN IF NOT EXISTS "notifHonks" boolean NOT NULL DEFAULT true,
        ADD COLUMN IF NOT EXISTS "notifSessions" boolean NOT NULL DEFAULT true,
        ADD COLUMN IF NOT EXISTS "notifFriendRequests" boolean NOT NULL DEFAULT true,
        ADD COLUMN IF NOT EXISTS "notifInvitations" boolean NOT NULL DEFAULT true
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user"
        DROP COLUMN IF EXISTS "notifHonks",
        DROP COLUMN IF EXISTS "notifSessions",
        DROP COLUMN IF EXISTS "notifFriendRequests",
        DROP COLUMN IF EXISTS "notifInvitations"
    `);
  }
}
