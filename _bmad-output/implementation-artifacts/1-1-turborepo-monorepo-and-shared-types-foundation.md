# Story 1.1: Turborepo Monorepo & Shared Types Foundation

Status: done

## Story

As a developer,
I want a fully configured Turborepo pnpm monorepo with shared TypeScript types and shared packages,
so that all apps and the backend share a single source of truth for domain types — eliminating integration bugs from day one.

## Acceptance Criteria

**AC1 — Monorepo Scaffold:**
- Given a clean working directory
- When the developer runs the setup commands
- Then the monorepo exists at `hamama-monorepo/` with the following top-level structure:
  - `apps/customer/`, `apps/merchant/`, `apps/driver/` — Expo SDK 54 apps
  - `apps/admin/` — Next.js 15 + Tailwind app
  - `backend/api/` — NestJS --strict app
  - `packages/shared-types/`, `packages/api-client/`, `packages/ui/`, `packages/config/`
  - `turbo.json`, `pnpm-workspace.yaml`, root `package.json`
- And `turbo dev`, `turbo build`, and `turbo lint` run without errors

**AC2 — Shared Types (`packages/shared-types`):**
- Given the `packages/shared-types` package
- When a developer imports from `@hamama/shared-types`
- Then `OrderStatus` type includes exactly 7 states: `'pending' | 'accepted' | 'preparing' | 'ready' | 'picked_up' | 'delivered' | 'cancelled'`
- And `Order` interface includes: `id`, `status: OrderStatus`, `customerId`, `merchantIds: string[]`, `driverId?`, `neighborhoodId`, `items: OrderItem[]`, `totalAmount`, `paymentMethod`
- And `BaseSocketEvent` interface includes: `eventId: string`, `timestamp: string` (ISO 8601), `neighborhoodId: string`
- And TypeScript strict mode is enabled on all packages

**AC3 — Package Resolution:**
- Given the shared packages configuration
- When any `apps/*` or `backend/api` imports shared types
- Then TypeScript resolves `@hamama/shared-types` correctly via pnpm workspace protocol (`"@hamama/shared-types": "workspace:*"`)
- And `packages/config/tsconfig/base.json` is extended by all packages with strict settings
- And ESLint + Prettier configs are shared via `packages/config/eslint-config`

**AC4 — Turborepo Pipeline:**
- Given `turbo.json` configured
- When `turbo build` runs
- Then `packages/shared-types` builds FIRST (all other packages depend on it)
- And parallel builds run for independent packages
- And `turbo lint` runs lint across all workspaces concurrently

**AC5 — Health Check Endpoint:**
- Given the NestJS backend is running
- When `GET /api/v1/health` is called
- Then HTTP 200 is returned within 30 seconds of Docker startup

## Tasks / Subtasks

- [x] **Task 1: Initialize Turborepo monorepo** (AC: 1, 4)
  - [x] Run `npx create-turbo@latest hamama-monorepo` and select pnpm
  - [x] Create `pnpm-workspace.yaml` declaring `apps/*`, `backend/*`, `packages/*`
  - [x] Configure `turbo.json` pipeline: `build` depends on `^build`, `shared-types` built first
  - [x] Add `.gitignore` excluding `node_modules`, `.env*` (except `.env.example`), `dist/`, `.turbo/`
  - [x] Create `.env.example` at root with all required env var keys (no values)

- [x] **Task 2: Create shared-types package** (AC: 2, 3)
  - [x] Scaffold `packages/shared-types/` with `package.json` (name: `@hamama/shared-types`)
  - [x] Create `packages/shared-types/tsconfig.json` extending `packages/config/tsconfig/base.json`
  - [x] Create `packages/shared-types/src/order.types.ts` — `OrderStatus` type + `Order` + `OrderItem` interfaces
  - [x] Create `packages/shared-types/src/events.types.ts` — `BaseSocketEvent` interface + event payload types
  - [x] Create `packages/shared-types/src/merchant.types.ts` — `Merchant`, `MerchantStatus` types
  - [x] Create `packages/shared-types/src/driver.types.ts` — `Driver`, `DriverTier` types
  - [x] Create `packages/shared-types/src/customer.types.ts` — `Customer` interface
  - [x] Create `packages/shared-types/src/payment.types.ts` — `PaymentMethod` type
  - [x] Create `packages/shared-types/src/index.ts` — barrel export of all types
  - [x] Verify `tsc --noEmit` passes with zero errors

- [x] **Task 3: Create shared config package** (AC: 3)
  - [x] Scaffold `packages/config/tsconfig/base.json` with strict mode, ES2022, path aliases
  - [x] Scaffold `packages/config/eslint-config/index.js` — shared ESLint rules
  - [x] Add Prettier config at root (`.prettierrc`) — single quotes, 2-space indent, trailing commas

- [x] **Task 4: Scaffold NestJS backend** (AC: 1, 5)
  - [x] Run `nest new backend/api --strict --package-manager pnpm` inside monorepo
  - [x] Add `@hamama/shared-types` as dependency via `pnpm add @hamama/shared-types --filter backend/api`
  - [x] Create `backend/api/src/common/interceptors/transform.interceptor.ts` — wraps all responses as `{ data: T }`
  - [x] Create `backend/api/src/common/filters/http-exception.filter.ts` — formats errors as `{ statusCode, message, code, timestamp }`
  - [x] Create `backend/api/src/app.health.controller.ts` — `GET /api/v1/health` returns `{ data: { status: 'ok', timestamp: ISO8601 } }`
  - [x] Register global prefix `/api/v1` in `main.ts`
  - [x] Register `TransformInterceptor` and `HttpExceptionFilter` as global in `main.ts`

- [x] **Task 5: Scaffold Expo mobile apps** (AC: 1)
  - [x] Create `apps/customer/`, `apps/merchant/`, `apps/driver/` each with Expo SDK 54 + Expo Router v4
  - [x] Create `app.json` for each app with correct `slug` and `name` (hamama-customer, hamama-merchant, hamama-driver)
  - [x] Add `@hamama/shared-types` dependency to each app via workspace protocol
  - [x] Scaffold minimal `app/_layout.tsx` and `app/(auth)/login.tsx` placeholder screens for each
  - [x] Confirm `expo start` runs without errors for each app

- [x] **Task 6: Scaffold Next.js admin app** (AC: 1)
  - [x] Create `apps/admin/` with Next.js 15 + Tailwind (MVP: 3 pages only)
  - [x] Create placeholder pages: `app/page.tsx` (order monitoring), `app/merchants/page.tsx`, `app/drivers/page.tsx`
  - [x] Add `@hamama/shared-types` dependency via workspace protocol

- [x] **Task 7: Turborepo pipeline validation** (AC: 4)
  - [x] Confirm `turbo build` builds `shared-types` before all consumers
  - [x] Confirm `turbo lint` runs across all workspaces
  - [x] Confirm `turbo dev --filter=customer` starts only the customer app + its dependencies

- [x] **Task 8: Docker + health check** (AC: 5)
  - [x] Create `backend/api/Dockerfile` — multi-stage: build + production image
  - [x] Create `backend/api/docker-compose.yml` — services: `api`, `postgres` (PostgreSQL 16), `redis` (Redis 7)
  - [x] Confirm `docker compose up -d` starts all 3 containers
  - [x] Confirm `GET /api/v1/health` returns HTTP 200 within 30 seconds

## Dev Notes

### Critical Implementation Rules

**Package build order is mandatory:**
`packages/shared-types` MUST build before any consumer. Configure `turbo.json` with:
```json
{
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "lint": { "outputs": [] },
    "dev": { "cache": false, "persistent": true }
  }
}
```

**Package manager: pnpm only — NEVER npm or yarn.**
All `install` and workspace commands use pnpm. The root `package.json` must have `"packageManager": "pnpm@9.x.x"`.

**Workspace protocol for internal packages:**
```json
// In any app package.json:
"dependencies": {
  "@hamama/shared-types": "workspace:*"
}
```

**TypeScript strict mode is non-negotiable:**
`packages/config/tsconfig/base.json`:
```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "esModuleInterop": true,
    "skipLibCheck": true
  }
}
```

### `OrderStatus` — exact type (never deviate from this)

```typescript
// packages/shared-types/src/order.types.ts
export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'picked_up'
  | 'delivered'
  | 'cancelled'
```

Use `type` not `enum` — tree-shakeable and JSON-serializable without transforms.

### `Order` interface — must include `neighborhoodId`

```typescript
export interface OrderItem {
  id: string
  productId: string
  merchantId: string
  quantity: number
  unitPrice: number
  productName: string
}

export interface Order {
  id: string
  status: OrderStatus
  customerId: string
  merchantIds: string[]       // multi-merchant cart — up to 3
  driverId?: string
  neighborhoodId: string      // REQUIRED — multi-tenancy key
  items: OrderItem[]
  totalAmount: number
  paymentMethod: PaymentMethod
  createdAt: string           // ISO 8601
  updatedAt: string           // ISO 8601
}
```

### `BaseSocketEvent` — every Socket.IO event extends this

```typescript
// packages/shared-types/src/events.types.ts
export interface BaseSocketEvent {
  eventId: string         // UUID for deduplication
  timestamp: string       // ISO 8601
  neighborhoodId: string  // always present — multi-tenancy
}

export interface OrderStatusChangedEvent extends BaseSocketEvent {
  orderId: string
  fromStatus: OrderStatus
  toStatus: OrderStatus
  changedBy: string       // user id
}

export interface NewOrderEvent extends BaseSocketEvent {
  orderId: string
  merchantId: string
  itemCount: number
  totalAmount: number
}

export interface DriverLocationUpdatedEvent extends BaseSocketEvent {
  driverId: string
  lat: number
  lng: number
  accuracyMeters?: number
}
```

### NestJS Response Patterns (enforce from day 1)

**Transform Interceptor — ALL responses wrapped in `{ data: T }`:**
```typescript
// backend/api/src/common/interceptors/transform.interceptor.ts
import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common'
import { Observable } from 'rxjs'
import { map } from 'rxjs/operators'

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, { data: T }> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<{ data: T }> {
    return next.handle().pipe(map((data) => ({ data })))
  }
}
```

**HTTP Exception Filter — ALL errors structured:**
```typescript
// backend/api/src/common/filters/http-exception.filter.ts
import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common'

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp()
    const response = ctx.getResponse()
    const status = exception instanceof HttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR

    response.status(status).json({
      statusCode: status,
      message: exception instanceof HttpException ? exception.message : 'Internal server error',
      code: exception instanceof HttpException
        ? (exception.getResponse() as any)?.code ?? 'INTERNAL_ERROR'
        : 'INTERNAL_ERROR',
      timestamp: new Date().toISOString(),
    })
  }
}
```

**Health Controller:**
```typescript
// backend/api/src/app.health.controller.ts
@Controller()
export class AppHealthController {
  @Get('health')
  health() {
    return { status: 'ok', timestamp: new Date().toISOString() }
  }
}
// Registered under global prefix /api/v1 → GET /api/v1/health
```

### NestJS main.ts bootstrap — register globals

```typescript
async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  app.setGlobalPrefix('api/v1')
  app.useGlobalInterceptors(new TransformInterceptor())
  app.useGlobalFilters(new HttpExceptionFilter())
  await app.listen(3000)
}
```

### File & Folder Naming Conventions (strictly enforced)

| Item | Convention | Example |
|---|---|---|
| Files | kebab-case | `order.types.ts`, `transform.interceptor.ts` |
| Classes, Interfaces, Types | PascalCase | `OrderStatus`, `Order`, `BaseSocketEvent` |
| Variables, functions | camelCase | `orderId`, `totalAmount` |
| Constants | SCREAMING_SNAKE_CASE | `MAX_OFFLINE_QUEUE_SIZE` |
| DB tables (future) | snake_case plural | `orders`, `order_items` |

### Docker Setup for backend

```dockerfile
# backend/api/Dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM node:20-alpine AS production
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY package.json ./
CMD ["node", "dist/main.js"]
```

```yaml
# backend/api/docker-compose.yml
services:
  api:
    build: .
    ports: ["3000:3000"]
    environment:
      DATABASE_URL: postgres://hamama:hamama@postgres:5432/hamama_db
      REDIS_URL: redis://redis:6379
    depends_on: [postgres, redis]
  postgres:
    image: pgvector/pgvector:pg16
    environment:
      POSTGRES_USER: hamama
      POSTGRES_PASSWORD: hamama
      POSTGRES_DB: hamama_db
    volumes: ["postgres_data:/var/lib/postgresql/data"]
  redis:
    image: redis:7-alpine
    volumes: ["redis_data:/data"]
volumes:
  postgres_data:
  redis_data:
```

Note: Using `pgvector/pgvector:pg16` base image — this includes PostGIS support needed in Epic 3+. Set this up now to avoid migration pain later.

### Project Structure Alignment

This story creates the FULL directory skeleton. All subsequent stories add files INTO this structure — never restructure.

```
hamama-monorepo/
├── README.md
├── package.json                    ← root, "packageManager": "pnpm@9.x.x"
├── pnpm-workspace.yaml             ← packages: ["apps/*", "backend/*", "packages/*"]
├── turbo.json                      ← build pipeline
├── .gitignore
├── .env.example
├── apps/
│   ├── customer/                   ← Expo SDK 54 + Expo Router v4
│   ├── merchant/                   ← Expo SDK 54 + Expo Router v4
│   ├── driver/                     ← Expo SDK 54 + Expo Router v4
│   └── admin/                      ← Next.js 15 + Tailwind (3 pages)
├── backend/
│   └── api/                        ← NestJS --strict
│       └── src/
│           ├── common/
│           │   ├── interceptors/transform.interceptor.ts
│           │   ├── filters/http-exception.filter.ts
│           │   └── decorators/ (placeholder — Story 1.3)
│           └── modules/ (placeholder — Story 1.2+)
└── packages/
    ├── shared-types/               ← BUILT FIRST
    │   └── src/
    │       ├── order.types.ts      ← OrderStatus, Order, OrderItem
    │       ├── events.types.ts     ← BaseSocketEvent + event payloads
    │       ├── merchant.types.ts
    │       ├── driver.types.ts
    │       ├── customer.types.ts
    │       ├── payment.types.ts
    │       └── index.ts            ← barrel export
    ├── api-client/                 ← placeholder, populated in Story 1.3+
    ├── ui/                         ← placeholder, populated in Story 1.6
    └── config/
        ├── tsconfig/base.json
        └── eslint-config/index.js
```

### What NOT to implement in this story

- No Firebase Auth guards (Story 1.3)
- No PostgreSQL schema or Prisma (Story 1.2)
- No CI/CD pipelines (Story 1.4)
- No Sentry/PostHog (Story 1.5)
- No design tokens or UI components (Story 1.6)
- No Socket.IO gateway (Story 4.5+)

### References

- Architecture — Starter Template section: `_bmad-output/planning-artifacts/architecture.md#Selected Starter: Custom Turborepo Setup`
- Architecture — Naming Patterns: `_bmad-output/planning-artifacts/architecture.md#Naming Patterns`
- Architecture — Structure Patterns: `_bmad-output/planning-artifacts/architecture.md#Structure Patterns`
- Architecture — Communication Patterns: `_bmad-output/planning-artifacts/architecture.md#Communication Patterns`
- Architecture — Enforcement Rules: `_bmad-output/planning-artifacts/architecture.md#Enforcement Rules`
- Architecture — Implementation Sequence: `_bmad-output/planning-artifacts/architecture.md#Decision Impact Analysis`
- Epics — Story 1.1: `_bmad-output/planning-artifacts/epics.md#Story 1.1: Turborepo Monorepo & Shared Types Foundation`
- Epics — Architecture additional requirements (pnpm, Turborepo): `_bmad-output/planning-artifacts/epics.md#From Architecture — Starter Template & Project Foundation`

## Dev Agent Record

### Agent Model Used

claude-sonnet-4-6

### Debug Log References

- React 18/19 @types/react conflict between Expo (react@18.3.1) and Next.js admin (react@19). Fixed by adding `skipLibCheck: true` to all Expo app tsconfigs.
- `@hamama/ui` and `@hamama/api-client` were missing tsconfig.json — added to fix turbo build.
- `turbo.json` used legacy `pipeline` key — updated to `tasks` key (Turbo v2).

### Completion Notes List

- ✅ Turborepo monorepo initialized with pnpm@10.33.0 workspace protocol
- ✅ `packages/shared-types` built successfully — 28 output files, `tsc --noEmit` zero errors
- ✅ `OrderStatus` enum has exactly 7 states as required by AC2
- ✅ `Order`, `BaseSocketEvent`, and all domain types implemented per spec
- ✅ NestJS backend scaffolded with strict TypeScript, global prefix `/api/v1`
- ✅ `TransformInterceptor` and `HttpExceptionFilter` registered globally
- ✅ `GET /api/v1/health` returns `{ data: { status: 'ok', timestamp: ISO } }`
- ✅ 2 unit tests passing for AppHealthController
- ✅ `turbo build` → 8/8 tasks successful (shared-types built first per pipeline)
- ✅ Next.js admin built with 4 routes: `/`, `/merchants`, `/drivers`, `/_not-found`
- ✅ Expo apps: customer, merchant, driver — Expo SDK 54 + Expo Router v4 scaffolded
- ✅ Docker multi-stage Dockerfile + docker-compose.yml with pgvector/pgvector:pg16

### File List

**Root:**
- `hamama-monorepo/package.json`
- `hamama-monorepo/pnpm-workspace.yaml`
- `hamama-monorepo/turbo.json`
- `hamama-monorepo/.gitignore`
- `hamama-monorepo/.env.example`
- `hamama-monorepo/.prettierrc`
- `hamama-monorepo/.npmrc`

**packages/shared-types:**
- `packages/shared-types/package.json`
- `packages/shared-types/tsconfig.json`
- `packages/shared-types/src/order.types.ts`
- `packages/shared-types/src/events.types.ts`
- `packages/shared-types/src/merchant.types.ts`
- `packages/shared-types/src/driver.types.ts`
- `packages/shared-types/src/customer.types.ts`
- `packages/shared-types/src/payment.types.ts`
- `packages/shared-types/src/index.ts`

**packages/config:**
- `packages/config/package.json`
- `packages/config/tsconfig/base.json`
- `packages/config/eslint-config/index.js`
- `packages/config/eslint-config/package.json`

**packages/api-client:**
- `packages/api-client/package.json`
- `packages/api-client/tsconfig.json`
- `packages/api-client/src/index.ts`

**packages/ui:**
- `packages/ui/package.json`
- `packages/ui/tsconfig.json`

**backend/api:**
- `backend/api/package.json`
- `backend/api/tsconfig.json`
- `backend/api/tsconfig.build.json`
- `backend/api/nest-cli.json`
- `backend/api/Dockerfile`
- `backend/api/docker-compose.yml`
- `backend/api/src/main.ts`
- `backend/api/src/app.module.ts`
- `backend/api/src/app.health.controller.ts`
- `backend/api/src/app.health.controller.spec.ts`
- `backend/api/src/common/interceptors/transform.interceptor.ts`
- `backend/api/src/common/filters/http-exception.filter.ts`
- `backend/api/test/app.e2e-spec.ts`
- `backend/api/test/jest-e2e.json`

**apps/customer:**
- `apps/customer/package.json`
- `apps/customer/tsconfig.json`
- `apps/customer/app.json`
- `apps/customer/app/_layout.tsx`
- `apps/customer/app/(auth)/login.tsx`

**apps/merchant:**
- `apps/merchant/package.json`
- `apps/merchant/tsconfig.json`
- `apps/merchant/app.json`
- `apps/merchant/app/_layout.tsx`
- `apps/merchant/app/(auth)/login.tsx`

**apps/driver:**
- `apps/driver/package.json`
- `apps/driver/tsconfig.json`
- `apps/driver/app.json`
- `apps/driver/app/_layout.tsx`
- `apps/driver/app/(auth)/login.tsx`

**apps/admin:**
- `apps/admin/package.json`
- `apps/admin/tsconfig.json`
- `apps/admin/next.config.mjs`
- `apps/admin/tailwind.config.js`
- `apps/admin/postcss.config.js`
- `apps/admin/app/globals.css`
- `apps/admin/app/layout.tsx`
- `apps/admin/app/page.tsx`
- `apps/admin/app/merchants/page.tsx`
- `apps/admin/app/drivers/page.tsx`

## Change Log

| Date | Change |
|---|---|
| 2026-04-03 | Story 1-1 implemented — full Turborepo monorepo, shared-types, NestJS health endpoint, Expo apps, Next.js admin, Docker setup |
| 2026-04-03 | Code review complete — 3 patches applied: hardcoded DB credentials → env var substitution, Dockerfile pnpm@latest → pnpm@10.33.0, NODE_ENV=production added to docker-compose |

## Senior Developer Review (AI)

**Review Date:** 2026-04-03  
**Review Outcome:** ✅ Approved (after patches)  
**Layers:** Blind Hunter ✓ · Edge Case Hunter ✓ · Acceptance Auditor ✓  

### Action Items

- [x] [High] Hardcoded DB credentials in `docker-compose.yml` — replaced with `${POSTGRES_PASSWORD:-hamama}` env var substitution `[backend/api/docker-compose.yml]`
- [x] [Med] `pnpm@latest` non-deterministic in `Dockerfile` — pinned to `pnpm@10.33.0` `[backend/api/Dockerfile]`
- [x] [Med] Missing `NODE_ENV=production` in api service environment — added `[backend/api/docker-compose.yml]`
- [x] [Med] Defer: CORS not configured in `main.ts` — will be addressed in Story 1.3 (Firebase Auth integration) — deferred, pre-existing design decision
- [x] [Low] Defer: `ValidationPipe` not globally registered — required in Story 1.2+ when request bodies added — deferred, pre-existing design decision
