import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadFileSecrets } from './file-secrets';

describe('loadFileSecrets', () => {
  it('loads X from X_FILE without overriding an explicit X', () => {
    const dir = mkdtempSync(join(tmpdir(), 'honks-secret-'));
    const file = join(dir, 'secret');
    writeFileSync(file, 's3cret\n');
    const env: NodeJS.ProcessEnv = {
      JWT_SECRET_FILE: file,
      DB_PASSWORD_FILE: file,
      DB_PASSWORD: 'explicit',
    };
    loadFileSecrets(env);
    expect(env.JWT_SECRET).toBe('s3cret');
    expect(env.DB_PASSWORD).toBe('explicit');
  });
});
