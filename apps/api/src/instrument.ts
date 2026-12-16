import * as Sentry from '@sentry/nestjs';
import { nodeProfilingIntegration } from '@sentry/profiling-node';
import { config } from 'dotenv';
import { resolve } from 'node:path';

// ConfigModule hasn't run yet — load .env manually so SENTRY_DSN is available
config({ path: resolve(__dirname, '../../../.env'), override: false });
config({ path: resolve(__dirname, '../.env'), override: false });

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: !!process.env.SENTRY_DSN,
  integrations: [nodeProfilingIntegration()],
  tracesSampleRate: 1.0,
  profileSessionSampleRate: 1.0,
  environment: process.env.NODE_ENV ?? 'development',
});
