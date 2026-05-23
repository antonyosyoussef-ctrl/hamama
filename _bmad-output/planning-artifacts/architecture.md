---
stepsCompleted:
  - step-01-init
  - step-02-context
  - step-03-starter
  - step-04-decisions
  - step-05-patterns
  - step-06-structure
  - step-07-validation
  - step-08-complete
workflowStatus: complete
lastStep: 8
completedAt: '2026-04-02'
inputDocuments:
  - _bmad-output/planning-artifacts/prd.md
  - _bmad-output/planning-artifacts/ux-design-specification.md
  - _bmad-output/planning-artifacts/product-brief-hamama.md
  - _bmad-output/planning-artifacts/product-brief-hamama-distillate.md
  - _bmad-output/planning-artifacts/research/domain-egypt-delivery-hamama-research-2026-04-01.md
  - _bmad-output/planning-artifacts/research/market-egypt-delivery-hamama-research-2026-04-01.md
  - _bmad-output/planning-artifacts/research/technical-hamama-tech-stack-research-2026-04-01.md
workflowType: 'architecture'
project_name: 'mobil app حمامة'
user_name: 'Youssef Boshra'
date: '2026-04-02'
---

# Architecture Decision Document

_This document builds collaboratively through step-by-step discovery. Sections are appended as we work through each architectural decision together._

---

## Project Context Analysis

### Requirements Overview

**Functional Requirements — Four Application Surfaces:**

| Application | Core Functions |
|---|---|
| **Customer App** | OTP phone login · Cart-first product search · Multi-merchant unified cart · Cash / Vodafone Cash / InstaPay payment · Order status tracking (preparing → picked up → delivered) · Referral system · GPS-based location · Emoji rating · First-order delight (personalized message + coupon) |
| **Merchant App** | OTP login · Two-button interface (New Orders / Ready Orders) · Audio alert + vibration · Offline order queue (30 min without connectivity) · Default inventory = available; one-tap hide for out-of-stock · Field agent onboarding flow |
| **Driver App** | OTP login · Accept/reject orders · Multi-stop route guidance (rule-based v1) · Pickup confirmation per merchant · Delivery confirmation with photo · Instant cashout request |
| **Admin Dashboard** | Order monitoring and management · Merchant onboarding approval · Driver management and payouts · Basic operations reporting |

**Non-Functional Requirements (Architecture-Driving):**

| Requirement | Target | Architectural Impact |
|---|---|---|
| Order placement → driver acceptance | < 60 seconds | Real-time WebSocket architecture required |
| End-to-end delivery time | < 45 minutes | Geospatial routing engine |
| App crash rate | < 0.5% of sessions | Robust error handling + monitoring |
| Payment success rate | > 95% | Payment retry logic + gateway fallback |
| Merchant offline resilience | 30 min queue | Local SQLite + sync mechanism (**architecture concern #1**) |
| System uptime | 99.5% during operating hours | Redundancy + health checks |
| Driver location update latency | < 5 seconds | High-frequency GPS streaming via WebSocket |

### Scale & Complexity

- **Primary domain:** Cross-platform Mobile + Real-time Backend + Geospatial
- **Complexity level:** High — Multi-sided Marketplace with Real-time Requirements
- **Project context:** Greenfield — single neighborhood launch, repeatable playbook
- **Apps in scope:** 4 (Customer · Merchant · Driver · Admin Dashboard)

**Complexity drivers:**
- Three distinct UX paradigms with different user mental models (order / fulfill / deliver)
- Multi-sided marketplace cold-start dynamics (merchants + drivers + customers must coexist)
- Real-time multi-stop driver routing and order state machine across three parties
- Trust & safety embedded in core UX (not optional)
- Egypt-specific integrations (Paymob, Vodafone Cash, InstaPay, informal GPS addressing)

### Recommended Technology Stack (from Technical Research)

| Layer | Technology | Rationale |
|---|---|---|
| **Mobile** | React Native + Expo | Bolt Food shipped in 2 months; TypeScript parity with backend; OTA updates; Paymob official SDK |
| **Backend** | NestJS (TypeScript) | Modular architecture maps to Hamama services; native Socket.IO; shared types with frontend |
| **Primary Database** | PostgreSQL + PostGIS | Geospatial queries (nearest driver/merchant), relational order data |
| **Cache / Real-time State** | Redis | High-frequency order status updates, driver location, session state |
| **Authentication** | Firebase Authentication | OTP phone login for all three user types |
| **Maps & Routing** | Google Maps Routes API | Multi-stop waypoints, 2-wheel vehicle support |
| **Payments** | Paymob | Vodafone Cash + InstaPay + all Egyptian banks + driver payout capability |
| **Push Notifications** | Expo Push Notifications | Unified FCM (Android) + APNs (iOS) from single API |
| **Merchant Offline Queue** | expo-sqlite (local SQLite) | Proven offline-first pattern; works on low-end Android; sync on reconnect |

### Technical Constraints & Dependencies

- **Mobile framework:** ✅ **React Native + Expo** (decided) — Paymob official SDK, OTA updates, TypeScript parity with backend
- **Cold-start architecture:** Must perform well at minimal load (8–10 merchants, one street) and scale without rewrite
- **Egyptian GPS accuracy:** Narrow alleyways and informal addressing require forgiving, descriptive location UX
- **Paymob sandbox testing:** Extensive testing required before launch (medium-severity payment instability risk)
- **Low-end Android devices:** Common in Egypt — performance on entry-level hardware is a real constraint

### Cross-Cutting Concerns Identified

1. **Real-time Order State Machine** — Distributed lifecycle spanning Customer → Merchant → Driver → Customer; affects all 4 apps simultaneously. Architecture approach: **Hybrid WebSocket (order state) + REST (CRUD operations)**
2. **Geolocation & Routing** — Cart-first algorithm (nearest merchant selection) + Driver multi-stop routing + real-time GPS tracking; requires PostGIS spatial queries
3. **Offline Resilience (Merchant App)** — Local SQLite queue with optimistic sync on reconnect; last-state-wins conflict resolution; this is **architecture concern #1** — merchant failure = customer churn = business failure
4. **Authentication & Security** — Firebase OTP for 3 distinct user roles with different permissions (customer / merchant / driver / admin)
5. **Multi-Tenancy** — Row-level tenant isolation with `neighborhood_id` on every table (simpler for MVP, scalable for multi-neighborhood expansion without schema changes)
6. **Push Notifications** — Multi-channel: Expo Push + in-app audio alerts (merchant) + SMS fallback
7. **Payment Reconciliation** — Driver instant cashout (80–85% cut) + multiple gateway support + cash-on-delivery reconciliation
8. **TypeScript End-to-End** — Shared types between React Native frontend and NestJS backend eliminate an entire class of integration bugs and accelerate development

---

## Starter Template Evaluation

### Primary Technology Domain

Cross-platform Mobile (3 apps) + Real-time Backend + Web Admin Dashboard

### Mobile Framework Decision: React Native + Expo SDK 54

**Decision:** React Native + Expo (over Flutter)

**Rationale:**

| Factor | React Native + Expo | Flutter |
|---|---|---|
| Paymob SDK | ✅ Official SDK | ⚠️ Community-only |
| OTA Updates | ✅ Expo EAS — no App Store wait | ❌ Full resubmission |
| Language parity with NestJS | ✅ TypeScript throughout | ❌ Dart = separate language |
| Monorepo fit | ✅ Shared TypeScript types | ⚠️ Dart incompatible with TS monorepo |
| Egypt developer talent pool | ✅ Large JS/TS ecosystem | ⚠️ Smaller |
| Delivery app precedent | ✅ Bolt Food: 2 months | ✅ Grab |

### Deployment Target

VPS (DigitalOcean / Hetzner) — full control, cost-effective. NestJS via Docker + Nginx reverse proxy.

### Selected Starter: Custom Turborepo Setup

**Initialization Commands:**

```bash
npx create-turbo@latest hamama-monorepo
cd hamama-monorepo
nest new backend/api --strict --package-manager pnpm
```

**Project Structure:**

```
hamama-monorepo/
├── apps/
│   ├── customer/          (Expo SDK 54 + Expo Router v4)
│   ├── merchant/          (Expo SDK 54 + Expo Router v4)
│   ├── driver/            (Expo SDK 54 + Expo Router v4)
│   ├── admin/             (Next.js 15 + Tailwind — MVP: 2-3 pages only)
│   └── merchant-web/      (README: Post-MVP — reserved slot)
├── backend/
│   └── api/               (NestJS --strict + pnpm)
│       └── src/modules/
│           ├── orders/        ← Order lifecycle (core)
│           ├── merchants/     ← Merchant management
│           ├── drivers/       ← Driver management + routing
│           ├── customers/     ← Customer profiles
│           ├── payments/      ← Paymob integration
│           ├── notifications/ ← Expo Push + SMS
│           └── neighborhoods/ ← Multi-tenancy unit
├── packages/
│   ├── shared-types/      (TypeScript domain interfaces — critical)
│   ├── api-client/        (Shared API call library for all 3 mobile apps)
│   ├── ui/                (Shared React Native components — mobile only for MVP)
│   └── config/            (Shared ESLint + TypeScript configs)
├── turbo.json
└── package.json           (pnpm workspaces)
```

**Key Shared Type (packages/shared-types):**

```typescript
// packages/shared-types/src/order.ts
export type OrderStatus =
  | 'pending' | 'accepted' | 'preparing'
  | 'ready' | 'picked_up' | 'delivered' | 'cancelled'

export interface Order {
  id: string
  status: OrderStatus
  customerId: string
  merchantIds: string[]      // multi-merchant cart
  driverId?: string
  neighborhoodId: string     // multi-tenancy
  items: OrderItem[]
  totalAmount: number
  paymentMethod: 'cash' | 'vodafone_cash' | 'instapay'
}
```

**NestJS Role Guards:**

```typescript
@UseGuards(CustomerGuard)   // customer routes
@UseGuards(MerchantGuard)   // merchant routes
@UseGuards(DriverGuard)     // driver routes
@UseGuards(AdminGuard)      // admin routes
// Firebase token → role claim verification
```

**Architectural Decisions Established by Starter:**

| Decision | Choice | Rationale |
|---|---|---|
| Package manager | pnpm | Faster, less disk, monorepo-native |
| Monorepo orchestration | Turborepo with `--filter` | Parallel builds + per-dev filtering |
| Mobile routing | Expo Router v4 (file-based) | Same mental model across all 3 apps |
| Mobile builds | EAS Build (cloud) | No Mac machine required on VPS |
| Backend structure | NestJS modular `--strict` | Business domain modules, owned individually |
| Shared types | `packages/shared-types` | Zero runtime cost, eliminates integration bugs |
| Shared API calls | `packages/api-client` | No duplicate fetch logic across 3 mobile apps |
| Code quality | ESLint + Prettier (shared config) | Consistent across all apps |
| Testing | Jest (unit) + Detox (E2E mobile) | Standard React Native testing stack |
| Admin MVP scope | 2-3 pages only | Order monitoring + Driver payout + Merchant approval |
| Dev workflow | `turbo dev --filter=customer` | Each developer runs only what they need |

---

## Core Architectural Decisions

### Decision Priority Analysis

**Critical Decisions (Block Implementation):**
- Order state model: State-based + audit history table
- Real-time communication: Hybrid Socket.IO + REST
- Mobile state management: React Query + Zustand separation
- Role-based access: 4 distinct NestJS Guards via Firebase token claims

**Important Decisions (Shape Architecture):**
- CI/CD: GitHub Actions + EAS Build + Docker + VPS
- Monitoring: Sentry + PostHog + UptimeRobot
- Environment separation: .env per stage, GitHub Actions Secrets

**Deferred Decisions (Post-MVP):**
- Event Sourcing (may revisit for order history at scale)
- Grafana + Prometheus (replace/augment PostHog when needed)
- merchant-web app (reserved monorepo slot)

---

### Decision 1: Data Architecture — Order Lifecycle

- **Decision:** State-based order model with dedicated audit history
- **Rationale:** Event Sourcing adds unnecessary complexity for MVP; state-based with history table provides full auditability without event store overhead
- **Affects:** orders module, all 3 mobile apps, admin dashboard

**Database schema pattern:**
```sql
-- orders table: current state
CREATE TYPE order_status AS ENUM (
  'pending', 'accepted', 'preparing',
  'ready', 'picked_up', 'delivered', 'cancelled'
);

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status order_status NOT NULL DEFAULT 'pending',
  customer_id UUID NOT NULL,
  driver_id UUID,
  neighborhood_id UUID NOT NULL,  -- multi-tenancy key
  payment_method VARCHAR(20) NOT NULL,
  total_amount DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- order_status_history: full audit trail
CREATE TABLE order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id),
  from_status order_status,
  to_status order_status NOT NULL,
  changed_by UUID NOT NULL,  -- user id
  changed_at TIMESTAMPTZ DEFAULT NOW()
);
```

**PostgreSQL CHECK constraint** prevents invalid state transitions at the database level.

---

### Decision 2: Real-time Communication — Hybrid Architecture

- **Decision:** Socket.IO for real-time events + REST for CRUD operations
- **Rationale:** REST is stateless and easier to test/cache; Socket.IO only carries the high-frequency, low-latency events that need it. Merchant offline sync uses REST on reconnect (not WebSocket).
- **Affects:** All 4 apps, NestJS backend, Redis

**Responsibility split:**

| Channel | Use Cases |
|---|---|
| **Socket.IO** | Order status changes · Driver location updates · New order alerts (merchant) · Driver acceptance notification |
| **REST (NestJS)** | Auth · User profiles · Product catalog · Order creation · Payment · History · Merchant offline sync |

**NestJS Gateway pattern:**
```typescript
@WebSocketGateway({ namespace: 'orders', cors: true })
export class OrdersGateway {
  @SubscribeMessage('order:status_changed')
  handleStatusChange(@MessageBody() data: OrderStatusChangedDto) {
    // broadcast to customer, merchant, driver rooms
  }
}
```

---

### Decision 3: Mobile State Management — React Query + Zustand

- **Decision:** TanStack Query v5 for server state + Zustand for local/UI state
- **Rationale:** Delivery apps are server-state-heavy; React Query handles caching, refetching, loading states, and optimistic updates natively. Zustand manages cart and UI state not tied to server.
- **Affects:** All 3 Expo mobile apps
- **Critical rule:** Cart state lives in Zustand only — never in React Query

**State ownership boundary:**

| State Type | Library | Examples |
|---|---|---|
| Server state | TanStack Query v5 | Orders, products, merchant data, driver location |
| Local/UI state | Zustand | Cart items, modal open/closed, selected filters |
| Optimistic updates | TanStack Query v5 | Merchant "Order Ready" tap — instant UI before server ack |

---

### Decision 4: CI/CD Pipeline

- **Decision:** GitHub Actions + EAS Build (mobile) + Docker + Nginx (backend on VPS)
- **Rationale:** Mobile and backend have fundamentally different build requirements; separating pipelines prevents coupling. EAS Build eliminates need for Mac hardware for iOS builds.
- **Affects:** All apps, deployment infrastructure
- **Security:** Environment variables via GitHub Actions Secrets — never committed to code

**Pipeline overview:**
```
Mobile pipeline:
git push → GitHub Actions → EAS Build (iOS + Android) → Expo OTA or Store

Backend pipeline:
git push → GitHub Actions → Docker build → SSH to VPS → docker compose up -d

VPS stack:
Nginx (reverse proxy + SSL via Certbot)
└── NestJS API (Docker container)
└── PostgreSQL (Docker container)
└── Redis (Docker container)
```

**Environment separation:** `.env.development` / `.env.staging` / `.env.production` — Paymob sandbox keys never reach production.

---

### Decision 5: Monitoring & Error Tracking

- **Decision:** Sentry (error tracking) + PostHog (product analytics) + UptimeRobot (uptime)
- **Rationale:** Sentry catches crashes before merchants report them; PostHog Session Replay reveals real merchant UX issues on low-end devices; UptimeRobot provides instant backend downtime alerts independent of app code.
- **Affects:** All 4 apps + backend

**Monitoring coverage:**

| Tool | What It Monitors | Alert Channel |
|---|---|---|
| **Sentry** | App crashes, API errors, unhandled exceptions | Email + Slack |
| **PostHog** | User funnels, Session Replay, feature flags | Dashboard |
| **UptimeRobot** | Backend uptime (ping every 5 min) | SMS + Email |

---

### Decision Impact Analysis

**Implementation Sequence (order matters):**
1. `packages/shared-types` — OrderStatus type first; everything else depends on it
2. PostgreSQL schema (orders + order_status_history + neighborhoods)
3. Firebase Auth + NestJS Guards (4 role guards)
4. NestJS REST endpoints (core CRUD)
5. Socket.IO Gateway (order state events)
6. React Query + Zustand setup in each mobile app
7. Expo Push Notifications + Merchant audio alerts
8. Paymob integration (sandbox → production)
9. EAS Build + GitHub Actions pipelines
10. Sentry + PostHog instrumentation

**Cross-Component Dependencies:**
- `shared-types.OrderStatus` → used by all 4 apps + NestJS backend
- `neighborhood_id` → required on every DB table from day 1 (multi-tenancy)
- Firebase token role claims → required before any protected route works
- Redis → required before Socket.IO Gateway goes live (stores room state)

---

## Implementation Patterns & Consistency Rules

**Critical conflict areas identified:** 9 categories where AI agents could make incompatible choices without explicit rules.

---

### Naming Patterns

**Database Naming Conventions:**
```
✅ snake_case for all tables and columns: orders, order_items, neighborhood_id
✅ Plural table names: orders (not order), merchants (not merchant)
✅ Foreign keys: customer_id (not fk_customer, not customerId)
✅ Index naming: idx_{table}_{column} → idx_orders_status, idx_orders_neighborhood_id
✅ Primary keys: id (UUID, not integer auto-increment)
```

**REST API Endpoint Conventions:**
```
✅ Plural + kebab-case: /api/v1/orders, /api/v1/order-items
✅ Nested resources: /api/v1/orders/:orderId/items
✅ Query params: camelCase → ?neighborhoodId=x, ?paymentMethod=cash
✅ Fixed prefix: /api/v1/ on all routes (never /api/ directly)
✅ Action endpoints: POST /api/v1/orders/:orderId/accept (not PATCH with status body)
```

**TypeScript Code Conventions:**
```
✅ PascalCase: classes, interfaces, types, enums → OrderStatus, MerchantDto
✅ camelCase: variables, functions, methods → orderId, getOrderById
✅ SCREAMING_SNAKE_CASE: constants → MAX_OFFLINE_QUEUE_SIZE, DEFAULT_DELIVERY_RADIUS_KM
✅ kebab-case: file names → order.service.ts, merchant-guard.ts, use-cart.hook.ts
✅ Barrel exports: each module folder has index.ts re-exporting public API
```

---

### Structure Patterns

**NestJS Module Structure (every module follows this exactly):**
```
modules/{domain}/
├── {domain}.module.ts
├── {domain}.controller.ts
├── {domain}.service.ts
├── {domain}.gateway.ts         ← Socket.IO events (if applicable)
├── {domain}.repository.ts      ← DB queries
├── dto/
│   ├── create-{domain}.dto.ts
│   └── update-{domain}-status.dto.ts
└── __tests__/
    ├── {domain}.service.spec.ts
    └── {domain}.controller.spec.ts
```

**Expo Mobile App Structure (every app follows this exactly):**
```
apps/{app-name}/
├── app/                        ← Expo Router (file-based routing ONLY)
│   ├── (auth)/
│   │   └── login.tsx
│   ├── (tabs)/
│   │   ├── home.tsx
│   │   └── orders.tsx
│   └── _layout.tsx
├── components/                 ← app-specific components only
├── hooks/                      ← custom React hooks
├── stores/                     ← Zustand stores (one file per domain)
└── constants/                  ← app-specific constants
```

**Test placement:** Co-located in `__tests__/` adjacent to source files — never a top-level `tests/` folder.

---

### Format Patterns

**API Success Response — always wrapped:**
```typescript
interface ApiResponse<T> {
  data: T
  meta?: {
    total?: number    // for paginated lists
    page?: number
    limit?: number
  }
}
// Example: { "data": { "id": "uuid", "status": "pending" } }
```

**API Error Response — always structured:**
```typescript
interface ApiError {
  statusCode: number
  message: string     // human-readable
  code: string        // machine-readable: ORDER_NOT_FOUND, PAYMENT_FAILED
  timestamp: string   // ISO 8601
}
// Example: { "statusCode": 404, "message": "Order not found", "code": "ORDER_NOT_FOUND", "timestamp": "2026-04-02T10:00:00Z" }
```

**Date/Time format:** ISO 8601 always (`2026-04-02T10:30:00Z`) — never Unix timestamps in API responses.

**JSON field naming:** camelCase in API responses (`orderId`, `neighborhoodId`) — PostgreSQL stores snake_case, NestJS transforms via `@Transform`.

---

### Communication Patterns

**Socket.IO Event Naming — `domain:action` format:**
```
✅ order:status_changed
✅ order:driver_assigned
✅ driver:location_updated
✅ merchant:new_order
❌ orderStatusChanged    (camelCase forbidden)
❌ ORDER_STATUS_CHANGED  (SCREAMING_CASE forbidden)
❌ statusChanged         (no domain prefix forbidden)
```

**Base Event Payload — every Socket.IO event includes:**
```typescript
interface BaseSocketEvent {
  eventId: string         // UUID for deduplication
  timestamp: string       // ISO 8601
  neighborhoodId: string  // multi-tenancy — always present
}
```

**React Query Key Convention:**
```typescript
// Centralized key factory per domain — never inline strings
const ORDER_KEYS = {
  all: ['orders'] as const,
  detail: (id: string) => ['orders', id] as const,
  byNeighborhood: (nId: string) => ['orders', 'neighborhood', nId] as const,
}
// ✅ queryKey: ORDER_KEYS.detail(orderId)
// ❌ queryKey: 'order-detail'
// ❌ queryKey: ['order', orderId]
```

---

### State Management Patterns

**State ownership boundary (strictly enforced):**

| State Type | Library | Examples |
|---|---|---|
| Server state | TanStack Query v5 | Orders, products, merchant data, driver location |
| Local / UI state | Zustand | Modal open/close, selected filters, notification banner |
| Cart state | Zustand ONLY | Cart items, totals, selected merchants |
| Form state | React Hook Form | Checkout form, address input, payment details |

**Zustand Store Pattern:**
```typescript
// One file per domain: stores/cart.store.ts
interface CartStore {
  items: CartItem[]
  addItem: (item: CartItem) => void
  removeItem: (itemId: string) => void
  clear: () => void
}
export const useCartStore = create<CartStore>((set) => ({ ... }))
```

---

### Process Patterns

**Error Handling:**
```typescript
// NestJS — HttpException always, never raw Error
throw new NotFoundException('ORDER_NOT_FOUND')   // ✅
throw new Error('Order not found')               // ❌

// Mobile — Sentry first, then user message
onError: (error: ApiError) => {
  Sentry.captureException(error)                 // always log first
  showToast(getLocalizedError(error.code))       // then show user-facing msg
}
```

**Authentication — Guards at Controller level only:**
```typescript
@Controller('orders')
@UseGuards(CustomerGuard)   // ✅ controller level
export class OrdersController {
  @Get(':id')
  // ❌ NEVER @UseGuards here — leads to inconsistency
  getOrder() {}
}
```

**Offline Sync (Merchant App):**
```
SQLite queue → REST sync on reconnect (never Socket.IO for sync)
Conflict resolution: last-state-wins
Max queue age: 30 minutes — older items discarded with Sentry log
```

---

### Enforcement Rules — All AI Agents MUST:

| Rule | Reason |
|---|---|
| Include `neighborhood_id` in every DB query | Multi-tenancy — omission = data leak between neighborhoods |
| Import `OrderStatus` from `shared-types` only — never redefine locally | Single source of truth |
| Wrap all API responses in `{ data: T }` | Consistency for `api-client` package |
| Name Socket events as `domain:action` | Prevents namespace collisions |
| Use Firebase role claims for authorization — never custom DB flags | DB flags are tamperable |
| Keep cart state in Zustand only — never in React Query | Server state / local state boundary |
| Use `ORDER_KEYS` factory for React Query keys — never inline strings | Cache invalidation correctness |
| Add `neighborhood_id` to every new DB table/entity from day 1 | Retroactive addition is costly |
| Co-locate tests in `__tests__/` — never top-level `tests/` | Monorepo structure consistency |

---

## Project Structure & Boundaries

### Complete Project Directory Structure

```
hamama-monorepo/
├── README.md
├── package.json                    ← pnpm workspaces root
├── pnpm-workspace.yaml
├── turbo.json                      ← Turborepo pipeline config
├── .gitignore
├── .env.example                    ← template, never committed
├── .github/
│   └── workflows/
│       ├── backend-deploy.yml      ← Docker build + SSH to VPS
│       ├── mobile-build.yml        ← EAS Build (iOS + Android)
│       └── ci.yml                  ← lint + test on PR
│
├── apps/
│   ├── customer/                   ← Customer Expo App
│   │   ├── app.json
│   │   ├── eas.json
│   │   ├── tsconfig.json
│   │   ├── package.json
│   │   ├── app/                    ← Expo Router (file-based)
│   │   │   ├── _layout.tsx
│   │   │   ├── (auth)/
│   │   │   │   ├── _layout.tsx
│   │   │   │   └── login.tsx
│   │   │   ├── (tabs)/
│   │   │   │   ├── _layout.tsx
│   │   │   │   ├── home.tsx        ← Cart-first product browse
│   │   │   │   ├── orders.tsx      ← Order history + tracking
│   │   │   │   └── profile.tsx
│   │   │   ├── checkout.tsx
│   │   │   ├── order/[id].tsx      ← Real-time order tracking
│   │   │   └── +not-found.tsx
│   │   ├── components/
│   │   │   ├── ProductCard.tsx
│   │   │   ├── CartSummary.tsx
│   │   │   └── OrderStatusBanner.tsx
│   │   ├── hooks/
│   │   │   ├── use-order-socket.ts ← Socket.IO subscription
│   │   │   └── use-location.ts
│   │   ├── stores/
│   │   │   └── cart.store.ts       ← Zustand: cart state ONLY here
│   │   └── constants/
│   │       └── query-keys.ts       ← ORDER_KEYS, PRODUCT_KEYS...
│   │
│   ├── merchant/                   ← Merchant Expo App
│   │   ├── app.json
│   │   ├── eas.json
│   │   ├── app/
│   │   │   ├── _layout.tsx
│   │   │   ├── (auth)/login.tsx
│   │   │   ├── new-orders.tsx      ← Two-button interface (main screen)
│   │   │   ├── ready-orders.tsx
│   │   │   └── inventory.tsx
│   │   ├── components/
│   │   │   ├── OrderAlertModal.tsx ← Audio alert + vibration
│   │   │   └── OrderCard.tsx
│   │   ├── hooks/
│   │   │   └── use-offline-queue.ts ← SQLite queue management
│   │   └── stores/
│   │       └── offline-queue.store.ts
│   │
│   ├── driver/                     ← Driver Expo App
│   │   ├── app.json
│   │   ├── eas.json
│   │   ├── app/
│   │   │   ├── _layout.tsx
│   │   │   ├── (auth)/login.tsx
│   │   │   ├── available.tsx       ← Accept/reject orders
│   │   │   ├── active-delivery.tsx ← Multi-stop route + map
│   │   │   └── earnings.tsx        ← Cashout screen
│   │   ├── components/
│   │   │   ├── RouteMap.tsx        ← Google Maps multi-stop
│   │   │   └── StopCard.tsx
│   │   └── hooks/
│   │       └── use-driver-location.ts ← GPS broadcast via Socket.IO
│   │
│   ├── admin/                      ← Admin Next.js App (MVP: 3 pages)
│   │   ├── package.json
│   │   ├── next.config.ts
│   │   ├── tailwind.config.ts
│   │   ├── app/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx            ← Order monitoring dashboard
│   │   │   ├── merchants/page.tsx  ← Merchant approval
│   │   │   └── drivers/page.tsx    ← Driver management + payouts
│   │   └── components/
│   │       └── OrdersTable.tsx
│   │
│   └── merchant-web/               ← Post-MVP (reserved slot — README only)
│
├── backend/
│   └── api/                        ← NestJS Backend
│       ├── package.json
│       ├── nest-cli.json
│       ├── tsconfig.json
│       ├── Dockerfile
│       ├── docker-compose.yml      ← api + postgres + redis
│       ├── .env.example
│       └── src/
│           ├── main.ts
│           ├── app.module.ts
│           ├── common/
│           │   ├── guards/
│           │   │   ├── customer.guard.ts
│           │   │   ├── merchant.guard.ts
│           │   │   ├── driver.guard.ts
│           │   │   └── admin.guard.ts
│           │   ├── filters/
│           │   │   └── http-exception.filter.ts
│           │   ├── interceptors/
│           │   │   └── transform.interceptor.ts  ← { data: T } wrapper
│           │   └── decorators/
│           │       └── current-user.decorator.ts
│           └── modules/
│               ├── orders/
│               │   ├── orders.module.ts
│               │   ├── orders.controller.ts
│               │   ├── orders.service.ts
│               │   ├── orders.gateway.ts    ← Socket.IO events
│               │   ├── orders.repository.ts
│               │   ├── dto/
│               │   │   ├── create-order.dto.ts
│               │   │   └── update-order-status.dto.ts
│               │   └── __tests__/
│               │       ├── orders.service.spec.ts
│               │       └── orders.controller.spec.ts
│               ├── merchants/
│               ├── drivers/
│               ├── customers/
│               ├── payments/
│               │   ├── payments.module.ts
│               │   ├── paymob.service.ts   ← Paymob integration
│               │   └── __tests__/
│               ├── notifications/          ← Expo Push + SMS fallback
│               └── neighborhoods/          ← Multi-tenancy unit
│
├── packages/
│   ├── shared-types/               ← CRITICAL: built first, depended on by all
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts            ← barrel export
│   │       ├── order.types.ts      ← OrderStatus enum, Order, OrderItem
│   │       ├── merchant.types.ts
│   │       ├── driver.types.ts
│   │       ├── customer.types.ts
│   │       ├── payment.types.ts
│   │       └── events.types.ts     ← BaseSocketEvent + all event payloads
│   │
│   ├── api-client/                 ← Shared API call library (all 3 mobile apps)
│   │   ├── package.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── orders.client.ts
│   │       ├── merchants.client.ts
│   │       └── query-keys.ts       ← ORDER_KEYS, MERCHANT_KEYS, DRIVER_KEYS
│   │
│   ├── ui/                         ← Shared React Native components
│   │   ├── package.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── Button.tsx
│   │       ├── LoadingSpinner.tsx
│   │       └── ErrorBoundary.tsx
│   │
│   └── config/
│       ├── eslint-config/
│       └── tsconfig/
│           └── base.json
│
└── infra/
    ├── nginx.conf
    ├── docker-compose.prod.yml
    └── scripts/
        └── deploy.sh
```

---

### Architectural Boundaries

**API Boundaries:**

| Boundary | Description |
|---|---|
| `POST /api/v1/auth/verify` | Firebase OTP verification — public endpoint |
| `GET/POST /api/v1/orders` | Customer-authenticated order operations |
| `POST /api/v1/orders/:id/accept` | Merchant-authenticated only |
| `POST /api/v1/orders/:id/pickup` | Driver-authenticated only |
| `ws://*/orders` | Socket.IO namespace — all three roles |
| `ws://*/drivers` | Socket.IO namespace — driver location stream |
| `POST /api/v1/payments/webhook` | Paymob webhook — IP whitelist enforced |
| `/api/v1/admin/*` | Admin-authenticated only |

**Core Data Flow:**

```
Customer places order
  → POST /api/v1/orders  (REST)
  → OrdersService → PostgreSQL (status: pending)
  → Socket.IO emit merchant:new_order → Merchant app
  → (If offline: SQLite queue, sync via REST on reconnect)

Merchant accepts
  → POST /api/v1/orders/:id/accept  (REST)
  → Socket.IO emit order:status_changed → Customer app

Driver assigned + delivers
  → POST /api/v1/orders/:id/deliver (+ photo)
  → PaymobService.cashout() → Driver instant payout (80-85%)
  → Socket.IO emit order:status_changed → Customer app
```

**External Integration Points:**

| Service | Location in codebase | Purpose |
|---|---|---|
| Firebase Auth | `common/guards/*.guard.ts` | Token verification on every request |
| Paymob | `modules/payments/paymob.service.ts` | All payments + driver cashout |
| Google Maps Routes API | `modules/drivers/routing.service.ts` | Multi-stop route calculation |
| Expo Push | `modules/notifications/expo-push.service.ts` | Push to all 3 apps |
| Sentry | All apps + NestJS global filter | Error capture |
| PostHog | 3 mobile apps | Product analytics + Session Replay |
| UptimeRobot | External (monitors `/api/v1/health`) | Backend uptime alerts |

### Requirements to Structure Mapping

| PRD Feature | Implementation Location |
|---|---|
| Cart-first product search | `apps/customer/app/(tabs)/home.tsx` + `modules/orders/orders.service.ts` (nearest-merchant algorithm) |
| Multi-merchant unified cart | `apps/customer/stores/cart.store.ts` + `packages/shared-types/order.types.ts` |
| Two-button merchant interface | `apps/merchant/app/new-orders.tsx` + `apps/merchant/app/ready-orders.tsx` |
| Audio alert for merchant | `apps/merchant/components/OrderAlertModal.tsx` |
| Merchant offline queue | `apps/merchant/hooks/use-offline-queue.ts` + `expo-sqlite` |
| Multi-stop driver routing | `apps/driver/components/RouteMap.tsx` + `modules/drivers/routing.service.ts` |
| Driver instant cashout | `apps/driver/app/earnings.tsx` + `modules/payments/paymob.service.ts` |
| Real-time order status | `orders.gateway.ts` (Socket.IO) + `apps/customer/hooks/use-order-socket.ts` |
| OTP login (all 3 apps) | `(auth)/login.tsx` in each app + Firebase Auth + `common/guards/` |
| Neighborhood multi-tenancy | `neighborhood_id` on all DB tables + `modules/neighborhoods/` |
| First Order Delight + coupon | Event `customer.first_order_completed` → `modules/notifications/` + `coupons` DB table |
| Empty state / waitlist mode | `neighborhoods.launch_status` column → Feature flag read on app load |

---

## Architecture Validation Results

### Coherence Validation ✅

**Decision Compatibility — all green:**

| Check | Result |
|---|---|
| React Native + NestJS = TypeScript end-to-end | ✅ |
| Turborepo + pnpm workspaces | ✅ |
| Expo Router v4 + TanStack Query v5 | ✅ |
| Socket.IO native in NestJS | ✅ |
| Firebase Auth + NestJS Guards | ✅ |
| PostGIS on PostgreSQL | ✅ |
| Redis + Socket.IO room state + BullMQ | ✅ |
| Paymob + React Native official SDK | ✅ |
| EAS Build on VPS (no Mac required) | ✅ |
| Prisma + NestJS type-safe schema | ✅ |

**Pattern Consistency:** All naming conventions, structure patterns, and communication patterns align with the chosen TypeScript-first stack. No contradictions found.

**Structure Alignment:** All 4 apps have defined file structures. All NestJS modules follow the same template. All integration points have explicit locations in the codebase.

---

### Requirements Coverage Validation ✅

**MVP Feature Coverage: 100%**

| PRD Requirement | Architectural Support |
|---|---|
| OTP phone login (all 3 apps) | ✅ Firebase Auth + Guards |
| Cart-first product search | ✅ `home.tsx` + nearest-merchant algo |
| Multi-merchant unified cart | ✅ `cart.store.ts` + `shared-types` |
| Cash / Vodafone Cash / InstaPay | ✅ `paymob.service.ts` |
| Real-time order status | ✅ Socket.IO gateway |
| Two-button merchant interface | ✅ `new-orders.tsx` + `ready-orders.tsx` |
| Audio alert + vibration | ✅ `OrderAlertModal.tsx` |
| Merchant offline queue 30 min | ✅ `expo-sqlite` + `use-offline-queue.ts` |
| Multi-stop driver routing | ✅ Google Maps Routes API + `routing.service.ts` |
| Driver instant cashout | ✅ BullMQ async job + `paymob.service.ts` |
| First Order Delight + coupon | ✅ Event-driven via `notifications` module |
| Empty state / waitlist mode | ✅ `neighborhoods.launch_status` feature flag |
| Admin: order + merchant + driver | ✅ 3 admin pages defined |

**NFR Coverage: 100%**

| NFR | Target | Architectural Solution |
|---|---|---|
| Order placement < 60s | ✅ | Socket.IO + Redis |
| Merchant offline 30 min | ✅ | SQLite queue |
| Payment success > 95% | ✅ | BullMQ async + cash fallback |
| Driver location < 5s | ✅ | Socket.IO GPS stream |
| App crash < 0.5% | ✅ | Sentry + global exception filter |
| System uptime 99.5% | ✅ | Docker health checks + UptimeRobot |

---

### Gap Analysis — Issues Found & Resolved

| Gap | Priority | Resolution |
|---|---|---|
| Database ORM not specified | 🔴 Critical | **Prisma** — schema-first, type-safe, NestJS native |
| Async jobs for cashout/notifications | 🔴 Critical | **BullMQ on existing Redis** — no new infrastructure |
| First Order Delight architecture | 🟡 Important | `customer.first_order_completed` event → notifications module + `coupons` table |
| Empty state / launch mode | 🟡 Important | `neighborhoods.launch_status` enum column as feature flag |
| "Flutter open decision" stale note | ⚠️ Fixed | Updated to React Native + Expo (decided) |

---

### Updated Architectural Additions (from validation)

**Addition 1: Prisma ORM**
- Replaces: TypeORM (was unspecified)
- Location: `backend/api/prisma/schema.prisma`
- Rationale: Schema-first workflow, strongest TypeScript types, best NestJS integration in 2026

**Addition 2: BullMQ on Redis**
```typescript
// Async jobs — never block HTTP requests for these:
// 1. Driver cashout (Paymob API call)
// 2. Expo Push Notifications
// 3. First Order Delight message + coupon generation
// Location: modules/payments/cashout.processor.ts
//           modules/notifications/push.processor.ts
```

**Addition 3: Coupons Table**
```sql
CREATE TABLE coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL,
  neighborhood_id UUID NOT NULL,
  discount_amount DECIMAL(10,2) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  redeemed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

**Addition 4: Neighborhood Launch Status**
```sql
ALTER TYPE neighborhood_status AS ENUM ('waitlist', 'soft_launch', 'active');
-- neighborhoods table gets: launch_status neighborhood_status DEFAULT 'waitlist'
-- Customer app reads this on init → shows waitlist screen or full app
```

---

### Architecture Completeness Checklist

**✅ Requirements Analysis**
- [x] Project context thoroughly analyzed
- [x] Scale and complexity assessed (High — multi-sided marketplace)
- [x] Technical constraints identified and resolved
- [x] Cross-cutting concerns mapped (8 concerns)

**✅ Architectural Decisions**
- [x] Mobile: React Native + Expo SDK 54
- [x] Backend: NestJS TypeScript strict
- [x] Database: PostgreSQL + PostGIS + Prisma ORM
- [x] Cache + Jobs: Redis + BullMQ
- [x] Real-time: Socket.IO hybrid + REST
- [x] Auth: Firebase OTP + 4 NestJS Guards
- [x] Payments: Paymob (async via BullMQ)
- [x] Monorepo: Turborepo + pnpm
- [x] CI/CD: GitHub Actions + EAS Build + Docker
- [x] Monitoring: Sentry + PostHog + UptimeRobot

**✅ Implementation Patterns**
- [x] Naming conventions (DB, API, TypeScript, files)
- [x] Module structure templates (NestJS + Expo)
- [x] API response formats (`{ data: T }` + error shape)
- [x] State ownership boundaries (Server/Local/Cart/Form)
- [x] Socket.IO event naming (`domain:action`)
- [x] 9 enforcement rules for AI agents

**✅ Project Structure**
- [x] Complete monorepo directory tree
- [x] All 4 apps defined to file level
- [x] All backend modules and files defined
- [x] All shared packages defined
- [x] Infrastructure files defined
- [x] 100% PRD features mapped to codebase locations

---

### Architecture Readiness Assessment

**Overall Status: ✅ READY FOR IMPLEMENTATION**

**Confidence Level: High**

**Key Strengths:**
- TypeScript end-to-end eliminates entire classes of integration bugs
- Monorepo with shared types ensures all 4 apps stay in sync
- BullMQ async jobs protect critical operations (cashout, notifications) from HTTP timeouts
- Merchant offline resilience is architecturally first-class, not an afterthought
- `neighborhood_id` multi-tenancy baked in from day 1
- Feature flag via `launch_status` solves cold-start UX without external service

**Post-MVP Enhancements (future backlog):**
- Redis Pub/Sub for horizontal scaling of Socket.IO (when > 1 server instance needed)
- Rate limiting per role on API endpoints
- Grafana + Prometheus replacing/augmenting PostHog for infrastructure metrics
- Event Sourcing for order history at scale (v2 consideration)
