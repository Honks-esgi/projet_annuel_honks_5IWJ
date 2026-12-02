import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedGames1796110470000 implements MigrationInterface {
  name = 'SeedGames1796110470000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "game" ("igdbId", "name", "slug", "coverUrl", "genres", "platforms", "onlineMax", "offlineMax", "active", "updatedAt") VALUES
      (114288, 'Valorant', 'valorant', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co2mvt.png', 'Tactical Shooter,FPS', 'PC', 10, 0, true, '2025-12-06T14:46:46.598334Z'),
      (119133, 'Elden Ring', 'elden-ring', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.png', 'RPG,Action', 'PC,PS5,Xbox Series,PS4,Xbox One', 6, 1, true, '2025-12-06T14:46:46.598334Z'),
      (11198, 'League of Legends', 'league-of-legends', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co49wj.png', 'MOBA,Strategy', 'PC', 10, 0, true, '2025-12-06T14:46:46.598334Z'),
      (1905, 'Fortnite', 'fortnite', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co3wk8.png', 'Battle Royale,Shooter', 'PC,PS5,Xbox Series,MOBILE', 100, 0, true, '2025-12-06T14:46:46.598334Z'),
      (101483, 'Apex Legends', 'apex-legends', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1tfj.png', 'Battle Royale,FPS', 'PC,PS5,Xbox Series,MOBILE', 60, 0, true, '2025-12-06T14:46:46.598334Z'),
      (9767, 'Minecraft', 'minecraft', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co49x5.png', 'Sandbox,Survival', 'PC,PS5,Xbox Series,MOBILE', 20, 1, true, '2025-12-06T14:46:46.598334Z'),
      (37974, 'Rocket League', 'rocket-league', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1rb2.png', 'Sports,Racing', 'PC,PS5,Xbox Series', 6, 2, true, '2025-12-06T14:46:46.598334Z'),
      (252649, 'CS2', 'cs2', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co6996.png', 'Tactical Shooter,FPS', 'PC', 10, 0, true, '2025-12-06T14:46:46.598334Z'),
      (136280, 'Overwatch 2', 'overwatch-2', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co5dtc.png', 'Hero Shooter,FPS', 'PC,PS5,Xbox Series', 12, 0, true, '2025-12-06T14:46:46.598334Z')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "game"`);
  }
}
