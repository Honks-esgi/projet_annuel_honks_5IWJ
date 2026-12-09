# syntax=docker/dockerfile:1
# context repo root
ARG NODE_IMAGE=node:22-alpine
ARG RUNTIME_IMAGE=dhi.io/node:22-alpine

FROM ${NODE_IMAGE} AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
RUN npm pkg delete scripts.prepare

FROM base AS dev
RUN npm ci --workspace=apps/web
COPY apps/web apps/web
WORKDIR /app/apps/web
EXPOSE 3001
CMD ["npm", "run", "dev"]

FROM base AS build
RUN npm ci --workspace=apps/web
COPY apps/web apps/web
RUN npm run build --workspace=apps/web

FROM ${RUNTIME_IMAGE} AS runner
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3001 \
    # listen all interfaces
    HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /app/apps/web/public ./apps/web/public
EXPOSE 3001
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3001)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "apps/web/server.js"]
