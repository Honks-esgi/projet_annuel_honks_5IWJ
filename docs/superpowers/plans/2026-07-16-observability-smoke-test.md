# Observability Smoke Test Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire minimum instrumentation in api, web, and mobile so metrics, logs, and traces are visible in Grafana.

**Architecture:** API sends all three signal types (Prometheus `/metrics`, Winston→Loki, OTLP→Tempo). Web sends server-side traces only via `@vercel/otel`. Mobile pings the API on startup so the API logs the hit with a `honks-mobile` label.

**Tech Stack:** NestJS 11, Next.js 16, Expo 54, prom-client, winston-loki, @opentelemetry/sdk-node, @vercel/otel

## Global Constraints

- Tempo OTLP HTTP endpoint: `http://tempo:4318` (not gRPC port 3200)
- Loki push endpoint: `http://loki:3100`
- `tracing.ts` must be the very first import in `main.ts` — before NestJS bootstrap
- `instrumentation.ts` for Next.js 16 is auto-detected — no `experimental` flag in `next.config.ts`
- All docker-compose service names (`tempo`, `loki`, `api`) are valid hostnames inside the Docker network
- Mobile uses `EXPO_PUBLIC_API_URL` env var; Expo only exposes vars prefixed `EXPO_PUBLIC_` to client code

---

## File Map

| File | Action | Task |
|---|---|---|
| `apps/api/package.json` | install 8 packages | 1 |
| `apps/api/src/tracing.ts` | create | 1 |
| `apps/api/src/main.ts` | modify | 1 |
| `apps/api/src/app.module.ts` | modify | 1 |
| `apps/web/package.json` | install 1 package | 2 |
| `apps/web/instrumentation.ts` | create | 2 |
| `apps/mobile/app/_layout.tsx` | modify | 3 |
| `.env` | add EXPO_PUBLIC_API_URL | 3 |

---

### Task 1: API — Metrics, Logs, Traces

**Files:**
- Create: `apps/api/src/tracing.ts`
- Modify: `apps/api/src/main.ts`
- Modify: `apps/api/src/app.module.ts`

**Interfaces:**
- Produces: `GET /metrics` endpoint (scraped by Prometheus), log stream `{app="honks-api"}` in Loki, traces in Tempo under service `honks-api`

---

- [ ] **Step 1: Install packages**

Run from `apps/api/`:
```bash
cd apps/api && npm install prom-client @willsoto/nestjs-prometheus winston nest-winston winston-loki @opentelemetry/sdk-node @opentelemetry/auto-instrumentations-node @opentelemetry/exporter-trace-otlp-http
```

Expected: `added N packages` with no errors.

---

- [ ] **Step 2: Create `apps/api/src/tracing.ts`**

```typescript
import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';

const sdk = new NodeSDK({
  serviceName: 'honks-api',
  traceExporter: new OTLPTraceExporter({
    url: 'http://tempo:4318/v1/traces',
  }),
  instrumentations: [getNodeAutoInstrumentations()],
});

sdk.start();
```

---

- [ ] **Step 3: Replace `apps/api/src/main.ts`**

```typescript
import './tracing';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { WinstonModule } from 'nest-winston';
import { Logger } from '@nestjs/common';
import * as winston from 'winston';
import LokiTransport from 'winston-loki';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: WinstonModule.createLogger({
      transports: [
        new winston.transports.Console({
          format: winston.format.combine(winston.format.timestamp(), winston.format.simple()),
        }),
        new LokiTransport({
          host: 'http://loki:3100',
          labels: { app: 'honks-api' },
          json: true,
          onConnectionError: (err) => console.error('Loki connection error', err),
        }),
      ],
    }),
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  new Logger('Bootstrap').log(`API started on port ${port}`);
}
bootstrap();
```

---

- [ ] **Step 4: Replace `apps/api/src/app.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrometheusModule } from '@willsoto/nestjs-prometheus';

@Module({
  imports: [PrometheusModule.register()],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
```

---

- [ ] **Step 5: Verify — metrics endpoint**

With the stack running (`npm run docker:dev`), run:
```bash
curl http://localhost:3000/metrics | head -20
```
Expected: output starting with `# HELP process_cpu_user_seconds_total` (Prometheus text format).

---

- [ ] **Step 6: Verify — Prometheus target**

Open `http://localhost:9090/targets` in a browser.
Expected: row for job `api` with State = **UP**.

---

- [ ] **Step 7: Verify — Loki logs**

Open Grafana at `http://localhost:3002`. Go to **Explore → Loki**.
Run query: `{app="honks-api"}`
Expected: at least one log line containing `API started on port 3000`.

---

- [ ] **Step 8: Verify — Tempo trace**

In Grafana Explore → **Tempo**, click **Search**, set Service Name = `honks-api`, click **Run query**.
Expected: at least one trace listed (generated by the `/metrics` scrape or the startup).

---

- [ ] **Step 9: Commit**

```bash
git add apps/api/src/tracing.ts apps/api/src/main.ts apps/api/src/app.module.ts apps/api/package.json apps/api/package-lock.json
git commit -m "feat(api): add Prometheus metrics, Loki logging, and OTLP traces"
```

---

### Task 2: Web — Server-Side Traces

**Files:**
- Create: `apps/web/instrumentation.ts`

**Interfaces:**
- Consumes: Tempo at `http://tempo:4318`
- Produces: traces in Tempo under service `honks-web`

---

- [ ] **Step 1: Install package**

Run from `apps/web/`:
```bash
cd apps/web && npm install @vercel/otel
```

Expected: `added N packages` with no errors.

---

- [ ] **Step 2: Create `apps/web/instrumentation.ts`**

Place this file at the root of `apps/web/` (same level as `package.json`, not inside `app/`):

```typescript
import { registerOTel } from '@vercel/otel';

export function register() {
  registerOTel({
    serviceName: 'honks-web',
    traceExporter: 'otlp',
    instrumentationConfig: {
      fetch: { ignoreUrls: [/\/api\/health/] },
    },
    attributes: {
      'deployment.environment': process.env.NODE_ENV ?? 'development',
    },
  });
}
```

Next.js 16 detects `instrumentation.ts` automatically and calls `register()` once on server startup. No config change needed.

---

- [ ] **Step 3: Set OTLP endpoint env var**

Add to `.env` at the project root:
```
OTEL_EXPORTER_OTLP_ENDPOINT=http://tempo:4318
```

`@vercel/otel` reads this standard OTEL env var automatically.

---

- [ ] **Step 4: Restart web container**

```bash
docker compose -f docker-compose.dev.yml restart web
```

---

- [ ] **Step 5: Verify — Tempo trace from web**

Trigger a page load: open `http://localhost:3001` in a browser.

In Grafana Explore → **Tempo**, click **Search**, set Service Name = `honks-web`, click **Run query**.
Expected: at least one trace listed.

---

- [ ] **Step 6: Commit**

```bash
git add apps/web/instrumentation.ts apps/web/package.json apps/web/package-lock.json .env
git commit -m "feat(web): add server-side OTLP traces via @vercel/otel"
```

---

### Task 3: Mobile — Startup Ping

**Files:**
- Modify: `apps/mobile/app/_layout.tsx`
- Modify: `.env` (root)

**Interfaces:**
- Consumes: `EXPO_PUBLIC_API_URL` env var, `GET /` on the API
- Produces: log line `{app="honks-mobile"}` in Loki (written by the API on receiving the ping)

---

- [ ] **Step 1: Add env var to `.env`**

Add to `.env` at the project root:
```
EXPO_PUBLIC_API_URL=http://api:3000
```

> Note: when running on a physical device (not in Docker), change this to your machine's LAN IP, e.g. `http://192.168.1.x:3000`.

---

- [ ] **Step 2: Modify `apps/mobile/app/_layout.tsx`**

Add a `useEffect` that fires once on mount to ping the API. The API will log the hit with label `app=honks-mobile`.

Current file has one `useEffect` for font loading. Add a second one below it:

```typescript
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { Syne_400Regular, Syne_700Bold, Syne_800ExtraBold } from '@expo-google-fonts/syne';
import { IBMPlexMono_400Regular, IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '../src/design/tokens';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded] = useFonts({ Syne_400Regular, Syne_700Bold, Syne_800ExtraBold, IBMPlexMono_400Regular, IBMPlexMono_600SemiBold });

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  useEffect(() => {
    const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';
    fetch(`${apiUrl}/?source=honks-mobile`).catch(() => {});
  }, []);

  if (!loaded) return null;

  return (
    <SafeAreaProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
    </SafeAreaProvider>
  );
}
```

The `?source=honks-mobile` query param lets the API log it with a distinct label.

---

- [ ] **Step 3: Log the mobile ping in the API**

Modify `apps/api/src/app.controller.ts` to log when the mobile ping is received:

```typescript
import { Controller, Get, Logger, Query } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  private readonly logger = new Logger(AppController.name);

  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(@Query('source') source?: string): string {
    if (source === 'honks-mobile') {
      this.logger.log('Mobile app started', { app: 'honks-mobile' });
    }
    return this.appService.getHello();
  }
}
```

---

- [ ] **Step 4: Restart and verify**

Restart the mobile app (or the Docker mobile container):
```bash
docker compose -f docker-compose.dev.yml restart mobile
```

Then in Grafana Explore → **Loki**, run:
```
{app="honks-api"} |= "Mobile app started"
```
Expected: log line containing `Mobile app started` with context `app=honks-mobile`.

---

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/app/_layout.tsx apps/api/src/app.controller.ts .env
git commit -m "feat(mobile): ping API on startup to generate honks-mobile log entry"
```
