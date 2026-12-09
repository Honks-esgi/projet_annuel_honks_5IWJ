// migrate test database
const { execSync } = require('node:child_process');
const { resolve } = require('node:path');

module.exports = async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      'TEST_DATABASE_URL is required for e2e tests (see docs/UTILISATION.md)',
    );
  }
  execSync(
    'npx typeorm-ts-node-commonjs migration:run -d src/database/data-source.ts',
    {
      cwd: resolve(__dirname, '..'),
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'inherit',
    },
  );
};
