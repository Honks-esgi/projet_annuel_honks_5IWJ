import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSessions1796111551140 implements MigrationInterface {
  name = 'CreateSessions1796111551140';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."session_participant_role_enum" AS ENUM('HOST', 'MEMBER')`,
    );
    await queryRunner.query(
      `CREATE TABLE "session_participant" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "sessionId" uuid NOT NULL, "userId" uuid NOT NULL, "role" "public"."session_participant_role_enum" NOT NULL DEFAULT 'MEMBER', "joinedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(), "leftAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_5ef0217953b38f4f6cb518ad063" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."session_status_enum" AS ENUM('ACTIVE', 'ENDED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "session" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "honkId" uuid NOT NULL, "creatorId" uuid NOT NULL, "status" "public"."session_status_enum" NOT NULL DEFAULT 'ACTIVE', "startedAt" TIMESTAMP WITH TIME ZONE, "endedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_f55da76ac1c3ac420f444d2ff11" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "session"`);
    await queryRunner.query(`DROP TYPE "public"."session_status_enum"`);
    await queryRunner.query(`DROP TABLE "session_participant"`);
    await queryRunner.query(
      `DROP TYPE "public"."session_participant_role_enum"`,
    );
  }
}
