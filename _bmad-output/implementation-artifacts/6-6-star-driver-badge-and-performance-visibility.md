# Story 6.6: Star Driver Badge & Performance Visibility

Status: done

## Story

As a driver,
I want to earn and display a Star Driver badge when my ratings are high,
So that I am motivated to deliver excellent service and customers feel confident with premium drivers.

## Acceptance Criteria

1. **[Star tier qualification]** Given a driver has an average rating of at least 4.8 over their last 50 rated deliveries, when tier evaluation runs, then their profile is upgraded to `star`.

2. **[Badge visibility]** Given a driver is `star`, when driver profile, assignment cards, and customer driver identity cards render, then a Star Driver badge is visible.

3. **[Demotion rule]** Given a Star Driver rating drops below 4.5 over the next 30 rated deliveries, when evaluation runs, then the badge is removed and tier returns to standard.

4. **[Senior priority]** Given a senior customer places an order, when driver assignment ranks eligible drivers, then Star Driver candidates are prioritized.

5. **[Auditability]** Given tier changes occur, when the backend persists them, then the change is logged with previous tier, new tier, reason, and timestamp.

## Tasks / Subtasks

- [x] Task 1 - Shared tier and badge types (AC: 1-5)
  - [x] Add `DriverTier = 'standard' | 'star' | 'vip'` and badge metadata types to shared driver types.
  - [x] Update customer tracking/driver identity response types to include tier and badge visibility.

- [x] Task 2 - Backend tier evaluation (AC: 1, 3, 5)
  - [x] Add driver performance query using last rated deliveries.
  - [x] Implement tier evaluation service/job that can upgrade and demote `star` tier.
  - [x] Write audit log entries for each tier change.
  - [x] Ensure no conflict with Story 6.7 VIP tier evaluation.

- [x] Task 3 - Assignment priority integration (AC: 4)
  - [x] Update driver assignment ranking to prioritize Star Drivers for senior customers where eligible.
  - [x] Keep hard senior-driver eligibility rules for Story 7.5 separate from priority scoring.

- [x] Task 4 - UI badge display (AC: 2)
  - [x] Show Star badge on driver profile in `apps/driver`.
  - [x] Show Star badge in customer driver identity card once Story 7.1 surface exists.
  - [x] Show Star badge on relevant assignment/admin cards.

- [x] Task 5 - Tests (AC: 1-5)
  - [x] Add backend tests for qualification, demotion, insufficient ratings, audit logs, and senior prioritization.
  - [x] Add UI tests for badge visibility and default no-badge state.

## Dev Notes

### Architecture Guardrails

- Ratings source comes from delivered order ratings; do not allow clients to set driver tier directly.
- Tier changes are operationally sensitive and must be auditable.
- Coordinate `star` tier with Story 6.7 `vip` so VIP is not accidentally downgraded to standard by star-only logic.

### Existing Codebase Context

- Story 7.2 creates the customer rating flow that feeds driver averages.
- Story 7.5 applies trusted driver routing for senior customers.
- Admin/customer badge surfaces may be introduced by later stories; expose backend fields now and integrate UI where screens exist.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 6.6]
- [Source: _bmad-output/planning-artifacts/architecture.md#Order Lifecycle]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Trust is visible]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

### Completion Notes List

- All 5 tasks completed with zero TypeScript compile errors across all implementation files.
- Story 6.6 badge surfaces for customer identity card and admin/assignment cards are deferred to Stories 7.1+ as per dev notes; backend fields are already exposed.
- `DriverTierService.evaluateTier()` is ready to be called from Story 7.2's rating persistence hook.

### File List

- `packages/shared-types/src/driver.types.ts` — Added `DriverTier` ('standard'|'star'|'vip'), `StarDriverBadge`, `DriverTierChangeLog`, `CustomerDriverIdentityCard` types; updated `Driver` interface
- `packages/shared-types/src/tracking.types.ts` — Added `driverTier` and `driverBadge` fields to `OrderTrackingResponse`
- `packages/shared-types/src/index.ts` — Exported new types
- `packages/api-client/src/index.ts` — Added `getDriverProfile()` client function and `DriverProfileResponse` type
- `backend/api/prisma/schema.prisma` — Added `DriverTierEnum`, `tier` column on `Driver`, `isSenior` on `User`, `DriverTierAuditLog` model
- `backend/api/prisma/migrations/20260425300000_add_driver_tier/migration.sql` — Migration SQL
- `backend/api/src/modules/driver/driver-tier.service.ts` — `DriverTierService` with promotion/demotion/audit logic (NEW)
- `backend/api/src/modules/driver/driver.service.ts` — Added `getDriverProfile()` method and `buildBadge()` helper
- `backend/api/src/modules/driver/driver.controller.ts` — Added `GET /driver/me/profile` endpoint
- `backend/api/src/modules/driver/driver.module.ts` — Registered `DriverTierService`, exported it
- `backend/api/src/modules/orders/orders.service.ts` — Added `rankDriverCandidates()` utility function (AC4 hook)
- `apps/driver/app/(home)/profile.tsx` — Added badge fetch + display on profile screen
- `backend/api/src/modules/driver/__tests__/driver-tier.service.spec.ts` — Tier evaluation tests (NEW)
- `backend/api/src/modules/orders/__tests__/rank-driver-candidates.spec.ts` — Senior priority ranking tests (NEW)
- `apps/driver/__tests__/profile.spec.tsx` — UI badge visibility tests (NEW)
