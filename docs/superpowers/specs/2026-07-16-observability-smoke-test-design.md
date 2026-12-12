# Observability Smoke Test Design

**Date:** 2026-07-16
**Scope:** Minimum instrumentation across api, web, and mobile to prove the Grafana/Loki/Tempo/Prometheus stack receives data.
**Goal:** Each signal type (metrics, logs, traces) visible in Grafana from at least one source. Not production observability — a smoke test.

---

## Architecture

Three independent instrumentation setups targeting the same backend stack. No shared code between apps.

```
API (NestJS)   ──  /metrics (scrape)    →  Prometheus
               ──  Loki HTTP push       →  Loki
               ──  OTLP HTTP traces     →  Tempo

Web (Next.js)  ──  OTLP HTTP traces     →  Tempo

Mobile (Expo)  ──  GET /               →  API  →  Loki (logged with label app=honks-mobile)

All backends   ──────────────────────────────────→  Grafana :3002
```

**Signals visible in Grafana after setup:**
- Loki: log streams labeled `app=honks-api` (startup + per-request) and `app=honks-mobile` (one entry per app start)
- Tempo: traces from API (auto-instrumented HTTP) and Web (server startup span)
- Prometheus: default Node.js process metrics from `GET /metrics` (memory, CPU, event loop lag)

---

## Components

### API (`apps/api/src/`)

| File | Change | Purpose |
|---|---|---|
| `tracing.ts` | new | Initializes OpenTelemetry SDK, exports to `http://tempo:4318/v1/traces` |
| `main.ts` | modified | Imports `tracing.ts` first; creates Winston logger with Console + Loki transport; logs startup message |
| `app.module.ts` | modified | Registers `PrometheusModule` to expose `GET /metrics` |

**New packages:**
```
prom-client
@willsoto/nestjs-prometheus
winston
nest-winston
winston-loki
@opentelemetry/sdk-node
@opentelemetry/auto-instrumentations-node
@opentelemetry/exporter-trace-otlp-http
```

### Web (`apps/web/`)

| File | Change | Purpose |
|---|---|---|
| `instrumentation.ts` | new (root of apps/web) | Registers `@vercel/otel` with service name `honks-web`, OTLP endpoint `http://tempo:4318` |

**New packages:**
```
@vercel/otel
```

### Mobile (`apps/mobile/`)

| File | Change | Purpose |
|---|---|---|
| `app/_layout.tsx` | modified | Adds `useEffect` on mount calling `GET` on the API base URL |

**New packages:** none

---

## Constraints

- Tempo OTLP endpoint: `http://tempo:4318` (HTTP, not gRPC) — both API and Web use this
- Loki push endpoint: `http://loki:3100` — API only
- Prometheus scrape: already configured in `prometheus.yml` targeting `api:3000`
- Mobile calls the API via the Docker internal hostname `api` in dev (or LAN IP if running on physical device)
- `instrumentation.ts` for Next.js 16 is auto-detected — no `experimental` flag needed
- `tracing.ts` must be the first import in `main.ts` before any NestJS bootstrap

---

## Success Criteria

- `http://localhost:9090/targets` shows `api` as UP
- `http://localhost:3000/metrics` returns Prometheus text format
- Grafana Explore → Loki → `{app="honks-api"}` returns at least one log line
- Grafana Explore → Loki → `{app="honks-mobile"}` returns at least one log line after mobile app starts
- Grafana Explore → Tempo → at least one trace with service name `honks-api` or `honks-web`

---

## Out of scope

- Browser-side instrumentation (Faro) — requires Grafana Alloy container
- Grafana Faro React Native — experimental, Expo compatibility unconfirmed
- Custom metrics or spans beyond what auto-instrumentation provides
- Grafana datasource provisioning (manual wiring in UI is acceptable for smoke test)
