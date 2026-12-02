import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFriendships1796111407536 implements MigrationInterface {
  name = 'CreateFriendships1796111407536';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."friendship_status_enum" AS ENUM('PENDING', 'ACCEPTED', 'DECLINED', 'BLOCKED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "friendship" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "requesterId" uuid NOT NULL, "receiverId" uuid NOT NULL, "status" "public"."friendship_status_enum" NOT NULL DEFAULT 'PENDING', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_dbd6fb568cd912c5140307075cc" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "friendship"`);
    await queryRunner.query(`DROP TYPE "public"."friendship_status_enum"`);
  }
}
