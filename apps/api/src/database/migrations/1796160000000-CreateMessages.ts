import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateMessages1796160000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "message" (
        "id"          uuid NOT NULL DEFAULT gen_random_uuid(),
        "senderId"    uuid NOT NULL,
        "recipientId" uuid NOT NULL,
        "content"     text NOT NULL,
        "createdAt"   timestamptz NOT NULL DEFAULT now(),
        "readAt"      timestamptz,
        CONSTRAINT "PK_message" PRIMARY KEY ("id"),
        CONSTRAINT "FK_message_sender"    FOREIGN KEY ("senderId")    REFERENCES "user"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_message_recipient" FOREIGN KEY ("recipientId") REFERENCES "user"("id") ON DELETE CASCADE
      );
      CREATE INDEX "IDX_message_sender"       ON "message" ("senderId");
      CREATE INDEX "IDX_message_recipient"    ON "message" ("recipientId");
      CREATE INDEX "IDX_message_conversation" ON "message" ("senderId", "recipientId");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "message"`);
  }
}
