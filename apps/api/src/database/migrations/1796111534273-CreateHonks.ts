import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateHonks1796111534273 implements MigrationInterface {
  name = 'CreateHonks1796111534273';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."honk_recipient_response_enum" AS ENUM('PENDING', 'ACCEPTED', 'DECLINED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "honk_recipient" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "honkId" uuid NOT NULL, "userId" uuid NOT NULL, "response" "public"."honk_recipient_response_enum" NOT NULL DEFAULT 'PENDING', "respondedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_15e6427798dc3ee085b543f3c29" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."honk_status_enum" AS ENUM('ACTIVE', 'EXPIRED', 'CANCELLED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "honk" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "creatorId" uuid NOT NULL, "gameId" integer NOT NULL, "message" text, "status" "public"."honk_status_enum" NOT NULL DEFAULT 'ACTIVE', "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_480fda1a7d661284a9828aaa99e" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "honk"`);
    await queryRunner.query(`DROP TYPE "public"."honk_status_enum"`);
    await queryRunner.query(`DROP TABLE "honk_recipient"`);
    await queryRunner.query(
      `DROP TYPE "public"."honk_recipient_response_enum"`,
    );
  }
}
