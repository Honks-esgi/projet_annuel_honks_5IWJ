import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddConstraints1796112240957 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Unique: one session per honk (prevents duplicate sessions on race)
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_session_honkId" ON "session"("honkId")`,
    );

    // Unique: one participant row per (session, user)
    await queryRunner.query(
      `ALTER TABLE "session_participant" ADD CONSTRAINT "UQ_session_participant_session_user" UNIQUE ("sessionId", "userId")`,
    );

    // Unique: one friendship per pair (bidirectional, using LEAST/GREATEST)
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_friendship_pair" ON "friendship"(LEAST("requesterId"::text, "receiverId"::text), GREATEST("requesterId"::text, "receiverId"::text))`,
    );

    // FK: friendship → user
    await queryRunner.query(
      `ALTER TABLE "friendship" ADD CONSTRAINT "FK_friendship_requester" FOREIGN KEY ("requesterId") REFERENCES "user"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "friendship" ADD CONSTRAINT "FK_friendship_receiver" FOREIGN KEY ("receiverId") REFERENCES "user"("id") ON DELETE CASCADE`,
    );

    // FK: honk → user
    await queryRunner.query(
      `ALTER TABLE "honk" ADD CONSTRAINT "FK_honk_creator" FOREIGN KEY ("creatorId") REFERENCES "user"("id") ON DELETE CASCADE`,
    );

    // FK: honk_recipient → honk + user
    await queryRunner.query(
      `ALTER TABLE "honk_recipient" ADD CONSTRAINT "FK_honk_recipient_honk" FOREIGN KEY ("honkId") REFERENCES "honk"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "honk_recipient" ADD CONSTRAINT "FK_honk_recipient_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE`,
    );

    // FK: session → honk + user
    await queryRunner.query(
      `ALTER TABLE "session" ADD CONSTRAINT "FK_session_honk" FOREIGN KEY ("honkId") REFERENCES "honk"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "session" ADD CONSTRAINT "FK_session_creator" FOREIGN KEY ("creatorId") REFERENCES "user"("id") ON DELETE CASCADE`,
    );

    // FK: session_participant → session + user
    await queryRunner.query(
      `ALTER TABLE "session_participant" ADD CONSTRAINT "FK_session_participant_session" FOREIGN KEY ("sessionId") REFERENCES "session"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "session_participant" ADD CONSTRAINT "FK_session_participant_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "session_participant" DROP CONSTRAINT "FK_session_participant_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "session_participant" DROP CONSTRAINT "FK_session_participant_session"`,
    );
    await queryRunner.query(
      `ALTER TABLE "session" DROP CONSTRAINT "FK_session_creator"`,
    );
    await queryRunner.query(
      `ALTER TABLE "session" DROP CONSTRAINT "FK_session_honk"`,
    );
    await queryRunner.query(
      `ALTER TABLE "honk_recipient" DROP CONSTRAINT "FK_honk_recipient_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "honk_recipient" DROP CONSTRAINT "FK_honk_recipient_honk"`,
    );
    await queryRunner.query(
      `ALTER TABLE "honk" DROP CONSTRAINT "FK_honk_creator"`,
    );
    await queryRunner.query(
      `ALTER TABLE "friendship" DROP CONSTRAINT "FK_friendship_receiver"`,
    );
    await queryRunner.query(
      `ALTER TABLE "friendship" DROP CONSTRAINT "FK_friendship_requester"`,
    );
    await queryRunner.query(`DROP INDEX "UQ_friendship_pair"`);
    await queryRunner.query(
      `ALTER TABLE "session_participant" DROP CONSTRAINT "UQ_session_participant_session_user"`,
    );
    await queryRunner.query(`DROP INDEX "UQ_session_honkId"`);
  }
}
