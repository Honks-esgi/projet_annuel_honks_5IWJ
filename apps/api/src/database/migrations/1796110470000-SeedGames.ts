import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedGames1796110470000 implements MigrationInterface {
  name = 'SeedGames1796110470000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "game" ("igdbId", "name", "slug", "coverUrl", "genres", "platforms", "onlineMax", "offlineMax", "active", "updatedAt") VALUES
      (114288, 'Valorant', 'valorant', 'https://images.igdb.com/igdb/image/upload/t_cover_big/cod8u8.jpg', 'Tactical Shooter,FPS', 'PC,PS5,Xbox Series', 10, 0, true, '2025-12-06T14:46:46.598334Z'),
      (119133, 'Elden Ring', 'elden-ring', 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900_2x.jpg', 'RPG,Action', 'PC,PS5,Xbox Series,PS4,Xbox One', 6, 1, true, '2025-12-06T14:46:46.598334Z'),
      (11198, 'League of Legends', 'league-of-legends', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co49wj.jpg', 'MOBA,Strategy', 'PC', 10, 0, true, '2025-12-06T14:46:46.598334Z'),
      (1905, 'Fortnite', 'fortnite', 'https://images.igdb.com/igdb/image/upload/t_cover_big/coda0c.jpg', 'Battle Royale,Shooter', 'PC,PS5,Xbox Series,Nintendo Switch,MOBILE', 100, 0, true, '2025-12-06T14:46:46.598334Z'),
      (101483, 'Apex Legends', 'apex-legends', 'https://images.igdb.com/igdb/image/upload/t_cover_big/codd3d.jpg', 'Battle Royale,FPS', 'PC,PS5,Xbox Series,Nintendo Switch', 60, 0, true, '2025-12-06T14:46:46.598334Z'),
      (9767, 'Minecraft', 'minecraft', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co8fu7.jpg', 'Sandbox,Survival', 'PC,PS5,Xbox Series,Nintendo Switch,MOBILE', 20, 1, true, '2025-12-06T14:46:46.598334Z'),
      (37974, 'Rocket League', 'rocket-league', 'https://images.igdb.com/igdb/image/upload/t_cover_big/cocyri.jpg', 'Sports,Racing', 'PC,PS5,Xbox Series,Nintendo Switch', 6, 2, true, '2025-12-06T14:46:46.598334Z'),
      (252649, 'CS2', 'cs2', 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/730/library_600x900_2x.jpg', 'Tactical Shooter,FPS', 'PC', 10, 0, true, '2025-12-06T14:46:46.598334Z'),
      (136280, 'Overwatch 2', 'overwatch-2', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co8pe1.jpg', 'Hero Shooter,FPS', 'PC,PS5,Xbox Series,Nintendo Switch', 12, 0, true, '2025-12-06T14:46:46.598334Z')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "game"`);
  }
}
