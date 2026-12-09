import { resolve } from 'node:path';
import * as dotenv from 'dotenv';
import { DataSource } from 'typeorm';
import { databaseConnectionOptions } from '../config/database.config';
import { loadFileSecrets } from '../config/file-secrets';

dotenv.config({ path: resolve(__dirname, '../../../../.env') });
loadFileSecrets();

export const AppDataSource = new DataSource({
  type: 'postgres',
  ...databaseConnectionOptions(process.env),
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  synchronize: false,
  logging: ['error', 'migration'],
});
