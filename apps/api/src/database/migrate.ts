import { AppDataSource } from './data-source';

async function migrate(): Promise<void> {
  await AppDataSource.initialize();
  try {
    const applied = await AppDataSource.runMigrations({ transaction: 'each' });
    console.log(
      applied.length
        ? `Applied migrations: ${applied.map((m) => m.name).join(', ')}`
        : 'No pending migrations',
    );
  } finally {
    await AppDataSource.destroy();
  }
}

migrate().catch((err: unknown) => {
  console.error('Migration failed', err);
  process.exit(1);
});
