import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIndexesAndIntegrity1796120000000 implements MigrationInterface {
  name = 'AddIndexesAndIntegrity1796120000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX "IDX_honk_creator" ON "honk" ("creatorId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_honk_recipient_user" ON "honk_recipient" ("userId")`,
    );
    // remove duplicates first
    await queryRunner.query(
      `DELETE FROM "honk_recipient" a USING "honk_recipient" b
       WHERE a."honkId" = b."honkId" AND a."userId" = b."userId" AND a."id" > b."id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "honk_recipient" ADD CONSTRAINT "UQ_honk_recipient_honk_user" UNIQUE ("honkId", "userId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_session_participant_user" ON "session_participant" ("userId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_friendship_requester_status" ON "friendship" ("requesterId", "status")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_friendship_receiver_status" ON "friendship" ("receiverId", "status")`,
    );
    await queryRunner.query(
      `ALTER TABLE "friendship" ADD CONSTRAINT "CHK_friendship_not_self" CHECK ("requesterId" <> "receiverId")`,
    );
    await queryRunner.query(
      `ALTER TABLE "honk" ADD CONSTRAINT "FK_honk_game" FOREIGN KEY ("gameId") REFERENCES "game"("igdbId") ON DELETE RESTRICT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "honk" DROP CONSTRAINT "FK_honk_game"`,
    );
    await queryRunner.query(
      `ALTER TABLE "friendship" DROP CONSTRAINT "CHK_friendship_not_self"`,
    );
    await queryRunner.query(`DROP INDEX "IDX_friendship_receiver_status"`);
    await queryRunner.query(`DROP INDEX "IDX_friendship_requester_status"`);
    await queryRunner.query(`DROP INDEX "IDX_session_participant_user"`);
    await queryRunner.query(
      `ALTER TABLE "honk_recipient" DROP CONSTRAINT "UQ_honk_recipient_honk_user"`,
    );
    await queryRunner.query(`DROP INDEX "IDX_honk_recipient_user"`);
    await queryRunner.query(`DROP INDEX "IDX_honk_creator"`);
  }
}
