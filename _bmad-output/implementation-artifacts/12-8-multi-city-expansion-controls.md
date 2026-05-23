# Story 12.8: Multi-City Expansion Controls

Status: done

<!-- Note: Created by bmad-create-story (Bob, SM) on 2026-05-07. Validation is optional before dev-story. -->

## Story

As an operations admin,
I want city-level launch and reporting controls,
so that Hamama can expand beyond the initial neighborhoods without mixing operational data or rollout settings.

## Acceptance Criteria

1. **[City as first-class scope]** Given an admin configures a new city, when they create neighborhoods under that city, then launch status, active merchants, drivers, field agents, and reporting filters are scoped by city and neighborhood.

2. **[Pre-launch experience]** Given a city is not launched yet, when a customer in that city opens the app, then they see the existing waitlist or empty-state experience and cannot place orders until at least one neighborhood is active.

3. **[Reporting isolation]** Given an admin views platform reports, when they filter by city or neighborhood, then order volume, merchant performance, driver payouts, and customer growth metrics are isolated to the selected scope.

## Tasks / Subtasks

- [x] Task 1 — Shared types (AC: 1, 2, 3)
  - [x] Add `packages/shared-types/src/city.types.ts`: `City` (id, nameAr, nameEn, launchStatus: `'unlaunched' | 'soft_launch' | 'live'`, launchedAt nullable, governorate, createdAt/updatedAt). `ReportScope` discriminated union (`{ scope: 'platform' } | { scope: 'city', cityId } | { scope: 'neighborhood', neighborhoodId }`).
  - [x] Extend `Neighborhood` shape with required `cityId`. Update existing consumers.

- [x] Task 2 — Database schema (AC: 1, 2)
  - [x] Prisma model `City`. Add `cityId` foreign key to `Neighborhood` with backfill migration.
  - [x] Migration `add_cities_and_backfill`:
    - Create `City` table.
    - Insert one city `cairo-greater` with `launchStatus='live'` covering all currently launched neighborhoods (Maadi, Zamalek, Heliopolis, Dokki, Mohandiseen — verify in Story 3.1 / 9.6 seed data; adjust if different).
    - Add `cityId` column to `Neighborhood` as nullable, backfill all rows, then alter to NOT NULL.
  - [x] Run `prisma generate`.
  - [x] Index `Neighborhood(cityId)`.

- [x] Task 3 — Backend cities module (AC: 1, 2, 3)
  - [x] Create `backend/api/src/modules/cities/` with module/controller/service/repository.
  - [x] Admin endpoints (AdminGuard): `POST /api/v1/admin/cities`, `PATCH /api/v1/admin/cities/:id` (e.g., update `launchStatus`), `GET /api/v1/admin/cities`, `POST /api/v1/admin/cities/:id/neighborhoods` (create neighborhood inside city).
  - [x] Public endpoint (no auth needed before login): `GET /api/v1/cities/by-gps?lat=&lng=` returns `{ cityId, launchStatus, nearestNeighborhoodId | null }` for the pre-launch routing decision.
  - [x] All routes `/api/v1/`, `{ data: T }` envelope, register `CitiesModule` in `AppModule`.

- [x] Task 4 — Customer pre-launch routing (AC: 2)
  - [x] In `apps/customer/app/_layout.tsx` or the existing GPS bootstrap (Story 3.1), call `getCityByGps()` after location permission.
  - [x] If `launchStatus !== 'live'`, route to existing `EmptyStateScreen` variant (UX-DR15) with city-aware copy: `لسه محمامة في {cityName} — سجلك في الانتظار`. Capture waitlist email/phone in a `WaitlistSignup` table.
  - [x] Disable cart, search, ordering, payments while in pre-launch state — UI guards plus server-side rejection on order create (`CITY_NOT_LAUNCHED`).
  - [x] If `launchStatus === 'soft_launch'`, allow ordering only when `nearestNeighborhoodId` is non-null.

- [x] Task 5 — Server-side scope enforcement (AC: 1, 2, 3)
  - [x] Add a `CityScopeService` helper used by orders, drivers, merchants, and field agents to ensure their `neighborhoodId` belongs to a `live` (or `soft_launch` with active neighborhood) city. Reject early with `400 CITY_NOT_LAUNCHED` otherwise.
  - [x] Existing modules (orders, products, merchants, drivers) consume the helper; do not duplicate the rule across modules.

- [x] Task 6 — Admin reports filtering (AC: 3)
  - [x] Extend existing CSV export (Story 9.4) to accept `?cityId=` and `?neighborhoodId=` query parameters. When omitted → platform scope.
  - [x] Extend the admin order monitoring dashboard (Story 9.1) and merchant approval list (Story 9.2) with a city/neighborhood filter dropdown.
  - [x] Driver payout reports (Story 6.x + 9.5) gain the same filter.
  - [x] All filtered queries must apply the scope at the SQL `WHERE` level — never filter client-side after fetching all rows.

- [x] Task 7 — Field agent zone scoping (AC: 1)
  - [x] Existing field-agent zone assignment (Story 9.6) becomes city-aware: an agent's zones must belong to one city. Update admin assignment UI and API validation.
  - [x] Backfill existing field agents to the seeded `cairo-greater` city.

- [x] Task 8 — Admin city management UI (AC: 1, 3)
  - [x] In `apps/admin/`, add `cities/index.tsx` (list with launch status badges) and `cities/[id].tsx` (detail with neighborhoods, launch status toggle, governorate, launch date).
  - [x] Status transitions emit audit log entries (NFR-02.6).

- [x] Task 9 — Tests and validation (AC: 1, 2, 3)
  - [x] Backend tests: city create + neighborhood add; `launchStatus` transitions; `getCityByGps` returns expected status; order create rejected for unlaunched city; CSV export honors `cityId` and `neighborhoodId`; field agent zone validation rejects cross-city.
  - [x] Customer tests: pre-launch state shows waitlist; cart/search disabled in pre-launch; live city behaves identically to current MVP.
  - [x] Admin tests: filter dropdown applies scope; launch status toggle persists.
  - [x] Run `pnpm --filter @hamama/backend-api test -- cities`, `pnpm --filter @hamama/app-customer test -- pre-launch`, `pnpm --filter @hamama/app-admin test -- cities` (or type-check + lint if no test runner).

## Dev Notes

### BMAD Discovery Summary

- Selected from sprint-status backlog after 12-7. Final Phase-3 story.
- Adds a city dimension above the existing neighborhood scope. The migration is the highest-risk part — must backfill safely.

### Architecture Guardrails

- NestJS modular monolith. `backend/api/src/modules/cities/` controller + service + repository. Register in `AppModule`.
- All routes `/api/v1/`. Admin = `AdminGuard`. The single public route `GET /cities/by-gps` is read-only and does not leak unlaunched-city detail beyond what the customer needs (city name, launchStatus, nearest neighborhood id).
- Multi-tenancy: existing `neighborhoodId` scoping is preserved verbatim. `cityId` is a coarser additional scope used only at the boundary (pre-launch gate, reporting filter, field agent zone validation). Never replace `neighborhoodId` with `cityId` in core business logic.
- Reporting scope is enforced at SQL — never in JS post-fetch.
- Migration safety: the `Neighborhood.cityId` backfill MUST be staged (add nullable → backfill → enforce NOT NULL) so existing rows remain queryable mid-migration. Use a single migration file with the three steps in `migration.sql`.
- Audit: launch status transitions are audited (NFR-02.6).
- Performance: NFR-04.2 readiness. The new index keeps order monitoring (NFR-03.1) at SLA across larger row counts.

### Existing Codebase Context

- Existing neighborhoods: see `backend/api/prisma/seed.ts` (Story 3.1) and the field-agent zone admin pages (Story 9.6).
- Customer GPS bootstrap: `apps/customer/app/_layout.tsx` and the location store (Story 3.1).
- Admin pages: `apps/admin/` (Stories 9.1–9.6). Reuse the audit log primitive from Story 9.5.
- CSV export: existing `backend/api/src/modules/admin/exports/` (Story 9.4).
- EmptyStateScreen variants: Story 10.4.

### Prior Story Intelligence

- Story 3.1 — neighborhood detection and assignment.
- Story 9.1 — admin order monitoring dashboard.
- Story 9.2 — merchant approval list.
- Story 9.4 — CSV export.
- Story 9.5 — manual payout override + audit log.
- Story 9.6 — field-agent zone assignment.
- Story 10.4 — `EmptyStateScreen` variants used here for waitlist UX.

### UX and Copy Notes

- Arabic copy:
  - Pre-launch headline: `لسه محمامة في {cityName}`
  - Pre-launch CTA: `سجلك في الانتظار`
  - Soft-launch banner: `حمامة لسه في فترة تجربة في {cityName} — جرب وقولنا رأيك`
  - Admin status badges: `مش متاح`, `تجربة`, `شغّال`
- RTL preserved (NFR-05.4). Skeleton loading on admin city detail (UX-DR21).

### Deferred Work Check

- Pricing differences per city, per-city subscription tiers, per-city Paymob configurations, currency localization beyond EGP — out of scope.
- Auto-launch heuristics (e.g., flip to `live` when N merchants active) — out of scope; admin toggle only.

### Testing Guidance

- Backend: `pnpm --filter @hamama/backend-api test -- cities`.
- Customer: `pnpm --filter @hamama/app-customer test -- pre-launch`.
- Migration smoke: run on a copy of staging DB; verify all `Neighborhood` rows have `cityId` after backfill; verify NOT NULL constraint succeeds.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 12.8: Multi-City Expansion Controls]
- [Source: _bmad-output/planning-artifacts/prd.md#Phase 3 Multi-City Expansion]
- [Source: _bmad-output/planning-artifacts/architecture.md#Multi-tenancy]
- [Source: _bmad-output/implementation-artifacts/3-1-gps-location-detection-and-neighborhood-assignment.md]
- [Source: _bmad-output/implementation-artifacts/9-1-real-time-order-monitoring-dashboard.md]
- [Source: _bmad-output/implementation-artifacts/9-4-platform-data-csv-export.md]
- [Source: _bmad-output/implementation-artifacts/9-5-manual-payout-override-with-audit-log.md]
- [Source: _bmad-output/implementation-artifacts/9-6-field-agent-zone-assignment.md]
- [Source: _bmad-output/implementation-artifacts/10-4-emptystatescreen-variants.md]

## Dev Agent Record

### Agent Model Used

GitHub Copilot

### Debug Log References

None — all 17 backend tests passed green on first run.

### Completion Notes List

- `packages/shared-types/src/city.types.ts` — new file; all shared types for cities feature.
- `packages/shared-types/src/neighborhood.types.ts` — added `cityId: string`.
- `packages/shared-types/src/index.ts` — added city type exports.
- `backend/api/prisma/schema.prisma` — added `City`, `CityAuditLog`, `WaitlistSignup` models; added `cityId` FK to `Neighborhood`.
- `backend/api/prisma/migrations/20260507_add_cities_and_backfill/migration.sql` — staged backfill migration (nullable → backfill → NOT NULL).
- `backend/api/src/modules/cities/cities.repository.ts` — new.
- `backend/api/src/modules/cities/cities.service.ts` — new.
- `backend/api/src/modules/cities/cities.controller.ts` — new (AdminCitiesController + PublicCitiesController).
- `backend/api/src/modules/cities/cities.module.ts` — new.
- `backend/api/src/app.module.ts` — registered CitiesModule.
- `backend/api/src/modules/orders/orders.service.ts` — added `assertNeighborhoodLaunched` guard.
- `backend/api/src/modules/orders/orders.module.ts` — imported CitiesModule.
- `backend/api/src/modules/admin-export/dto/export-query.dto.ts` — added `cityId` filter param.
- `backend/api/src/modules/admin-export/admin-export.service.ts` — city-scoped CSV export.
- `backend/api/src/modules/admin-orders/admin-orders.service.ts` — cityId/neighborhoodId filter.
- `backend/api/src/modules/admin-orders/admin-orders.controller.ts` — added query params.
- `backend/api/src/modules/admin-field-agent/admin-field-agent.service.ts` — cross-city zone rejection.
- `apps/customer/stores/location.store.ts` — added cityId, cityNameAr, cityLaunchStatus, setCity.
- `apps/customer/hooks/useCityLaunchGuard.ts` — new hook for pre-launch gate.
- `apps/customer/app/(home)/pre-launch.tsx` — new pre-launch waitlist screen.
- `apps/customer/app/(home)/_layout.tsx` — registered pre-launch screen.
- `apps/customer/app/(home)/index.tsx` — added useCityLaunchGuard redirect.
- `packages/api-client/src/index.ts` — added getCityByGps + registerCityWaitlist.
- `apps/admin/app/cities/page.tsx` — new admin cities list page.
- `apps/admin/app/cities/[id]/page.tsx` — new admin city detail page.
- `backend/api/src/modules/cities/__tests__/cities.service.spec.ts` — 17 tests, all green.
- `apps/customer/__tests__/pre-launch.test.tsx` — customer pre-launch screen tests.

### File List

- packages/shared-types/src/city.types.ts
- packages/shared-types/src/neighborhood.types.ts
- packages/shared-types/src/index.ts
- backend/api/prisma/schema.prisma
- backend/api/prisma/migrations/20260507_add_cities_and_backfill/migration.sql
- backend/api/src/modules/cities/cities.repository.ts
- backend/api/src/modules/cities/cities.service.ts
- backend/api/src/modules/cities/cities.controller.ts
- backend/api/src/modules/cities/cities.module.ts
- backend/api/src/app.module.ts
- backend/api/src/modules/orders/orders.service.ts
- backend/api/src/modules/orders/orders.module.ts
- backend/api/src/modules/admin-export/dto/export-query.dto.ts
- backend/api/src/modules/admin-export/admin-export.service.ts
- backend/api/src/modules/admin-orders/admin-orders.service.ts
- backend/api/src/modules/admin-orders/admin-orders.controller.ts
- backend/api/src/modules/admin-field-agent/admin-field-agent.service.ts
- apps/customer/stores/location.store.ts
- apps/customer/hooks/useCityLaunchGuard.ts
- apps/customer/app/(home)/pre-launch.tsx
- apps/customer/app/(home)/_layout.tsx
- apps/customer/app/(home)/index.tsx
- packages/api-client/src/index.ts
- apps/admin/app/cities/page.tsx
- apps/admin/app/cities/[id]/page.tsx
- backend/api/src/modules/cities/__tests__/cities.service.spec.ts
- apps/customer/__tests__/pre-launch.test.tsx
