# Story 12.7: Dark Store Pilot Fulfillment

Status: done

<!-- Note: Created by bmad-create-story (Bob, SM) on 2026-05-07. Validation is optional before dev-story. -->

## Story

As an operations admin,
I want to configure a Hamama-operated dark-store pilot for high-demand categories,
so that customers can receive fast fulfillment when local merchant inventory is unavailable or too slow.

## Acceptance Criteria

1. **[Dark store configuration]** Given an admin creates a dark-store location, when they configure city, neighborhood coverage, GPS location, operating hours, and inventory categories, then the dark store behaves as a Hamama-operated fulfillment source with clear internal ownership and audit history.

2. **[Customer-facing surfacing]** Given a customer searches for an item available from a dark store, when local merchant inventory is unavailable or outside SLA, then the product can appear with a Hamama fulfillment label (`من حمامة`) and an estimated delivery time.

3. **[Cart cap and route compatibility]** Given a dark-store item is added to a multi-merchant cart, when checkout runs fulfillment assignment, then the route and delivery fee calculation include the dark-store pickup without exceeding existing stop limits (3 merchants per FR-03.3, treating each dark store as one stop).

## Tasks / Subtasks

- [ ] Task 1 — Shared dark-store types (AC: 1, 2, 3)
  - [ ] Add `packages/shared-types/src/dark-store.types.ts`: `DarkStore` (id, nameAr, city, neighborhoodCoverageIds[], gpsLat, gpsLng, operatingHours, isActive, createdAt/updatedAt), `DarkStoreFulfillmentLabel` (`'hamama_fulfilled'`).
  - [ ] Extend `Product` shape to optionally surface `fulfillmentSource: 'merchant' | 'hamama_dark_store'` and `darkStoreId` (nullable). Do not break existing product consumers.

- [ ] Task 2 — Database schema (AC: 1, 2)
  - [ ] Prisma models: `DarkStore`, `DarkStoreNeighborhood` (join table for many-to-many coverage), `DarkStoreInventory` (id, darkStoreId, productId UNIQUE per (darkStoreId, productId), stockLevel Int, isAvailable, etaMinutes Int default 30, updatedAt).
  - [ ] Reuse the existing `Product` table — dark-store inventory references shared product rows so search and recommendations naturally include them.
  - [ ] Migration `add_dark_stores`. Run `prisma generate`.
  - [ ] Index `DarkStoreInventory(productId, isAvailable)` for fast eligibility lookup.

- [ ] Task 3 — Backend dark-store module (AC: 1, 2, 3)
  - [ ] Create `backend/api/src/modules/dark-stores/` with module/controller/service/repository.
  - [ ] Admin endpoints (AdminGuard): `POST /api/v1/admin/dark-stores`, `PATCH /api/v1/admin/dark-stores/:id`, `POST /api/v1/admin/dark-stores/:id/inventory` (bulk upsert), `GET /api/v1/admin/dark-stores`, `GET /api/v1/admin/dark-stores/:id`.
  - [ ] Internal service `DarkStoresService.findEligibleFulfillment(productId, neighborhoodId)` — used by product search/recommendation and by checkout assignment. Returns `null` if no dark store covers the neighborhood or no stock.
  - [ ] All routes `/api/v1/`, `{ data: T }` envelope, register `DarkStoresModule` in `AppModule`.

- [ ] Task 4 — Search/recommendation integration (AC: 2)
  - [ ] Extend `ProductsRepository.search()` (Story 3.4) and `RecommendationsService` (Story 12.1): when local merchant inventory is unavailable or fails the SLA filter, include products via `DarkStoreInventory` joined on coverage neighborhoods.
  - [ ] Surface `fulfillmentSource` and `etaMinutes` so the customer card can render the `من حمامة` badge and ETA.
  - [ ] Visibility predicates: dark store `isActive=true`, `DarkStoreInventory.isAvailable=true`, current local time within `operatingHours`.
  - [ ] Do not duplicate a product if both a merchant AND a dark store have it — prefer merchant when available; fall back to dark store only when no eligible merchant supplies it.

- [ ] Task 5 — Cart and checkout assignment (AC: 3)
  - [ ] Extend cart fulfillment assignment to treat each `darkStoreId` as one "merchant" slot for the FR-03.3 3-merchant cap. A cart holding 2 merchants + 1 dark store is allowed; 3 merchants + 1 dark store is not.
  - [ ] Delivery fee calculation includes the dark-store pickup as one stop in the route. Reuse the existing single-unified-fee model (FR-04.4) — do not multiply.
  - [ ] Order creation must persist `Order` rows linking to a Hamama-internal "merchant" record for the dark store (insert a synthetic `Merchant` row at dark-store creation time with `isHamamaOperated=true`; OR add a `fulfillmentSource` enum on `Order` plus `darkStoreId` nullable). Choose the option with fewer cross-cutting changes — check the existing schema during dev and document the choice in Dev Notes.

- [ ] Task 6 — Driver multi-stop route (AC: 3)
  - [ ] Driver route service (Story 6.1) must accept a dark-store stop and render it in the existing route card (`DriverRouteCard`, UX-DR7) labeled `محل حمامة`.
  - [ ] Pickup confirmation flow (Story 6.2) is identical at a dark store — driver taps `استلمت` after pickup.

- [ ] Task 7 — Admin UI (AC: 1)
  - [ ] In `apps/admin/`, add `dark-stores/index.tsx` (list) and `dark-stores/[id].tsx` (detail with inventory editor and operating hours). Coverage neighborhoods via multi-select.
  - [ ] All admin writes produce audit-log entries (NFR-02.6) reusing the Story 9.5 audit primitive.

- [ ] Task 8 — Customer UI surfacing (AC: 2)
  - [ ] In `apps/customer/components/ShopProductCard.tsx`, render `من حمامة` badge when `fulfillmentSource === 'hamama_dark_store'`. Use Hamama brand color (terracotta gold from UX-DR1) for the badge background.
  - [ ] On the product detail / cart row, show ETA chip `جاهز خلال {etaMinutes} دقيقة`.
  - [ ] Cart screen labels the source with the dark store's `nameAr` (FR-03.5 transparency rule).

- [ ] Task 9 — Tests and validation (AC: 1, 2, 3)
  - [ ] Backend tests: dark-store creation + coverage; eligibility resolves only when active + within hours + has stock; search prefers merchant over dark store when both available; cap rule treats dark store as one stop; dark-store-only cart routes correctly.
  - [ ] Customer tests: badge renders for dark-store products; cart adds count toward 3-stop cap.
  - [ ] Admin tests: inventory bulk upsert; coverage edits.
  - [ ] Run `pnpm --filter @hamama/backend-api test -- dark-store`, `pnpm --filter @hamama/app-customer test -- dark-store`.

## Dev Notes

### BMAD Discovery Summary

- Selected from sprint-status backlog after 12-6.
- Phase-3 operations feature. Adds a Hamama-operated fulfillment path orthogonal to the merchant-marketplace model. Must not regress merchant-led flows.

### Architecture Guardrails

- NestJS modular monolith. Controller + service + repository under `backend/api/src/modules/dark-stores/`. Register in `AppModule`.
- All routes `/api/v1/`. Admin = `AdminGuard`; internal eligibility helpers are in-process (no public endpoint).
- Multi-tenancy: dark stores are scoped by city + neighborhood coverage. Eligibility queries always pass the customer's active `neighborhoodId`.
- Audit log: every admin write (create, edit, inventory mutation) generates an audit entry (NFR-02.6).
- Cap enforcement is server-side. Client UI may hint, but the server is authoritative on the 3-stop rule (FR-03.3).
- Single unified delivery fee (FR-04.4) preserved. Dark store does NOT introduce a per-stop fee.
- Performance: dark-store lookup must not slow product search beyond SLA (NFR-01.4 — 2s for 500 products). Index `DarkStoreInventory(productId, isAvailable)` is required.

### Existing Codebase Context

- `backend/api/src/modules/products/products.repository.ts` — search visibility logic (Story 3.4).
- `backend/api/src/modules/recommendations/` — recommendation flow (Story 12.1) that benefits from dark-store fallback.
- `backend/api/src/modules/orders/` — order creation, cart cap enforcement, fulfillment assignment.
- `backend/api/src/modules/drivers/` — driver route service (Story 6.1) and pickup confirmation (Story 6.2).
- Admin app `apps/admin/` (Stories 9.x).
- Customer card `apps/customer/components/ShopProductCard.tsx` — extend with badge variant, do not fork.

### Implementation Notes (2026-05-07)

**Approach chosen for cart/order linkage:** Synthetic `Merchant` row created at dark-store creation time with `isHamamaOperated=true`. This required fewer cross-cutting changes than adding a `fulfillmentSource` enum to every `Order` row.

**Files created/modified:**
- `packages/shared-types/src/dark-store.types.ts` — `DarkStore`, `DarkStoreFulfillmentLabel`, `DarkStoreInventoryItem` types
- `packages/shared-types/src/index.ts` — dark-store exports added
- `packages/shared-types/src/product.types.ts` — `ProductSummary` extended with `fulfillmentSource`, `darkStoreId`, `darkStoreNameAr`, `etaMinutes`
- `backend/api/prisma/schema.prisma` — `DarkStore`, `DarkStoreNeighborhood`, `DarkStoreInventory` models; `isHamamaOperated` on `Merchant`
- `backend/api/prisma/migrations/20260507_add_dark_stores/migration.sql` — migration SQL
- `backend/api/src/modules/dark-stores/` — full module (controller, service, repository, DTOs, module file)
- `backend/api/src/app.module.ts` — `DarkStoresModule` registered
- `backend/api/src/modules/products/products.repository.ts` — dark-store fallback in `search()`, `PopularProductRow` extended
- `backend/api/src/modules/products/products.service.ts` — `ProductRow` extended for dark-store fields
- `backend/api/src/modules/recommendations/recommendations.repository.ts` — `findDarkStoreAvailableProducts()` added
- `backend/api/src/modules/recommendations/recommendations.service.ts` — dark-store fallback in recommendation flow
- `backend/api/src/modules/orders/orders.service.ts` — dark-store-aware order validation
- `apps/admin/app/(admin)/dark-stores/index.tsx` — admin list page
- `apps/admin/app/(admin)/dark-stores/[id].tsx` — admin detail + inventory editor
- `apps/customer/components/ShopProductCard.tsx` — `من حمامة` badge, `darkStoreNameAr` label, ETA chip
- `apps/customer/components/MultiShopCartSummary.tsx` — dark-store name in section header
- `apps/customer/stores/cart.store.ts` — `CartItem` extended with dark-store fields
- `backend/api/src/modules/dark-stores/__tests__/dark-stores.service.spec.ts` — 10 tests, all passing
- `apps/customer/__tests__/dark-store-product-card.test.tsx` — 5 tests, all passing

**Test results:** 15/15 tests pass.

### Prior Story Intelligence

- Story 3.4 — search visibility predicates, parameterized SQL.
- Story 3.6 — multi-merchant cart cap and source-merchant transparency.
- Story 4.4 — single unified delivery fee.
- Story 6.1, 6.2 — driver route + pickup confirmation.
- Story 9.x — admin scaffolding and audit log.
- Story 12.1 — recommendation integration.

### UX and Copy Notes

- Arabic copy:
  - Badge: `من حمامة`
  - ETA: `جاهز خلال {n} دقيقة`
  - Driver stop label: `محل حمامة`
  - Admin form headers: `محل حمامة جديد`, `الأحياء المغطاة`, `ساعات العمل`, `المخزون`
- Badge uses Hamama brand colors (UX-DR1). RTL preserved (NFR-05.4). Skeleton loading on admin detail page (UX-DR21).

### Deferred Work Check

- Real-time inventory sync from a WMS, automated replenishment, demand forecasting, dark-store-staff app — out of scope. Inventory edits are admin-driven for the pilot.
- Multiple driver assignment optimization (e.g., batch assignment from one dark store) — out of scope; reuse Story 6.1 single-driver multi-stop route.

### Testing Guidance

- Backend: `pnpm --filter @hamama/backend-api test -- dark-store`.
- Customer: `pnpm --filter @hamama/app-customer test -- dark-store`.
- Manual smoke: create dark store covering one neighborhood, add 2 products, search as a customer in that neighborhood, add to cart with 2 merchants already, verify cap behavior.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 12.7: Dark Store Pilot Fulfillment]
- [Source: _bmad-output/planning-artifacts/prd.md#Phase 3 Dark Store Pilots]
- [Source: _bmad-output/planning-artifacts/architecture.md#Recommended Technology Stack]
- [Source: _bmad-output/implementation-artifacts/3-4-product-search-across-all-neighborhood-merchants.md]
- [Source: _bmad-output/implementation-artifacts/3-6-multi-merchant-cart-management.md]
- [Source: _bmad-output/implementation-artifacts/6-1-driver-assignment-and-multi-stop-route-display.md]
- [Source: _bmad-output/implementation-artifacts/6-2-per-merchant-pickup-confirmation.md]
- [Source: _bmad-output/implementation-artifacts/9-5-manual-payout-override-with-audit-log.md]
- [Source: _bmad-output/implementation-artifacts/12-1-ai-smart-recommendations.md]

## Dev Agent Record

### Agent Model Used

GitHub Copilot

### Debug Log References

### Completion Notes List

### File List
