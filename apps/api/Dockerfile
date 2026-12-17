FROM node:24-slim AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/assets/package.json packages/assets/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/ui/package.json packages/ui/package.json
RUN npm ci --workspace=api --workspace=@sagrada-familia/contracts --include-workspace-root \
  && mkdir -p /app/apps/api/node_modules

FROM deps AS builder
COPY packages/contracts packages/contracts
COPY apps/api apps/api
RUN npm run build -w @sagrada-familia/contracts \
  && ./node_modules/.bin/tsc -p apps/api/tsconfig.build.json \
  && cp apps/api/src/prisma/contract.json apps/api/dist/prisma/contract.json

FROM node:24-slim AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json ./package.json
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder /app/packages/contracts/package.json ./packages/contracts/package.json
COPY --from=builder /app/packages/contracts/dist ./packages/contracts/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/prisma.config.ts ./apps/api/prisma.config.ts
COPY --from=builder /app/apps/api/migrations ./apps/api/migrations
COPY --from=builder /app/apps/api/src/prisma/contract.prisma ./apps/api/src/prisma/contract.prisma
COPY --from=builder /app/apps/api/src/prisma/contract.json ./apps/api/src/prisma/contract.json
COPY --from=builder /app/apps/api/src/prisma/contract.d.ts ./apps/api/src/prisma/contract.d.ts

WORKDIR /app/apps/api
EXPOSE 4000
CMD ["node", "dist/main.js"]
