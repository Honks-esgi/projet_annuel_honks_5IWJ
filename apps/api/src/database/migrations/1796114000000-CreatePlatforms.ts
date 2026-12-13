import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePlatforms1796114000000 implements MigrationInterface {
  name = 'CreatePlatforms1796114000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "platform" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "key" character varying NOT NULL,
        "label" character varying NOT NULL,
        "active" boolean NOT NULL DEFAULT true,
        "sortOrder" integer NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_platform_key" UNIQUE ("key"),
        CONSTRAINT "PK_platform_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      INSERT INTO "platform" ("key", "label", "active", "sortOrder") VALUES
      ('PC', 'PC', true, 1),
      ('PS5', 'PS5', true, 2),
      ('XBOX', 'Xbox', true, 3),
      ('SWITCH', 'Switch', true, 4),
      ('MOBILE', 'Mobile', true, 5)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "platform"`);
  }
}
