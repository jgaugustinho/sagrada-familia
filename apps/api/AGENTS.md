# AGENTS.md — API (NestJS)

This app uses a modern ESM-only version of NestJS. Documentation index: https://docs.nestjs.com/llms.txt

Official NestJS agent skills live in the monorepo root (`.agents/skills`) and can be updated with `npx @nestjs/skills add --agent agents`.

## Critical Conventions

- **ESM Only:** Relative imports in TypeScript files MUST end in `.js` (e.g., `./app.service.js`). `__dirname` does not exist; use `import.meta.dirname`.
- **Port & Env:** The API runs on port `4000` (configured via `API_PORT` in the root `.env`).
- **Validation:** Supports Standard Schema (`StandardSchemaValidationPipe` with Zod/Valibot) or `class-validator` via global `ValidationPipe`.
- **First-Party Packages:** Prefer official NestJS packages when needed (`@nestjs/config`, `@nestjs/authentication`, `@nestjs/authorization`, `@nestjs/throttler`, `@nestjs/storage`, `@nestjs/event-emitter`, `@nestjs/schedule`).
- **Verification & CLI Commands:** On Windows, prefer direct `tsc` (`./node_modules/.bin/tsc -p apps/api/tsconfig.build.json` or `tsc --noEmit`) instead of `nest build` / `npm run build -w api`, as `@nestjs/cli` can leave lingering child process handles in PowerShell. Always set `PRISMA_DISABLE_TELEMETRY=1` when running `prisma` CLI commands so telemetry requests do not stall in offline or sandboxed shells.