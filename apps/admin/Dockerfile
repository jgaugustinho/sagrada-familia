FROM node:24-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/assets/package.json packages/assets/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/ui/package.json packages/ui/package.json
RUN npm ci --workspace=admin --workspace=@sagrada-familia/contracts --workspace=@sagrada-familia/ui --workspace=@sagrada-familia/assets --include-workspace-root

COPY packages/contracts packages/contracts
COPY packages/ui packages/ui
COPY packages/assets packages/assets
COPY apps/admin apps/admin

ARG VITE_API_URL=http://localhost:4000
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build -w admin

FROM nginx:1.27-alpine AS runner
COPY apps/admin/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/admin/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
