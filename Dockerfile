# syntax=docker/dockerfile:1
# The page is built once, and what runs holds only what running needs.
FROM node:26-trixie-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN npm ci --no-audit --no-fund -w packages/core -w apps/server -w apps/web --include-workspace-root
COPY packages packages
COPY apps/server apps/server
COPY apps/web apps/web
RUN npm run build -w apps/web

FROM node:26-trixie-slim AS needs
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY apps/server/package.json apps/server/
RUN npm ci --omit=dev --no-audit --no-fund -w packages/core -w apps/server

FROM node:26-trixie-slim
ENV NODE_ENV=production SUTNA_DATA=/data
WORKDIR /app
COPY --from=needs /app/node_modules node_modules
COPY package.json ./
COPY packages/core/package.json packages/core/
COPY packages/core/src packages/core/src
COPY packages/core/migrations packages/core/migrations
COPY apps/server/package.json apps/server/
COPY apps/server/src apps/server/src
COPY --from=build /app/apps/web/dist apps/web/dist
# The pictures of the invented people, which only SUTNA_DEMO shows.
COPY apps/web/public/demo apps/web/public/demo
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8080/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "apps/server/src/main.ts"]
