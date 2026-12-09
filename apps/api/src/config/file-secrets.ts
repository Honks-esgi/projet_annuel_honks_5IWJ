import { readFileSync } from 'node:fs';

// docker k8s file secrets
export function loadFileSecrets(env: NodeJS.ProcessEnv = process.env): void {
  for (const [key, path] of Object.entries(env)) {
    if (!key.endsWith('_FILE') || !path) continue;
    const target = key.slice(0, -'_FILE'.length);
    if (env[target]) continue;
    env[target] = readFileSync(path, 'utf8').trim();
  }
}
