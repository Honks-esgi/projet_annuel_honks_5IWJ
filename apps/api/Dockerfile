# syntax=docker/dockerfile:1
# context repo root
ARG NODE_IMAGE=node:22-alpine
ARG RUNTIME_IMAGE=gcr.io/distroless/nodejs22-debian13:nonroot

FROM ${NODE_IMAGE} AS base
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
# no git hooks
RUN npm pkg delete scripts.prepare

FROM base AS dev
RUN npm ci --workspace=apps/api
COPY apps/api apps/api
WORKDIR /app/apps/api
EXPOSE 3000
CMD ["npm", "run", "start:dev"]

FROM base AS build
RUN npm ci --workspace=apps/api
COPY apps/api apps/api
RUN npm run build --workspace=apps/api && mkdir -p apps/api/uploads/avatars

FROM base AS prod-deps
RUN npm ci --workspace=apps/api --omit=dev && mkdir -p apps/api/node_modules

FROM ${RUNTIME_IMAGE} AS runner
ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /app/apps/api/package.json ./apps/api/package.json
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=65532:65532 /app/apps/api/uploads ./apps/api/uploads
WORKDIR /app/apps/api
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  # node is not in the distroless path
  CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["dist/start.js"]
