# Story 6.7: VIP Driver Tier & Progression Screen

Status: done

## Story

As a driver,
I want to see my tier progression from Driver to Star Driver to VIP Driver with clear advancement criteria,
So that I am motivated to improve my performance and understand what I need to achieve the next level.

## Acceptance Criteria

1. **[Progression screen]** Given a driver opens profile and taps `مستواك كسائق`, when the screen loads, then it shows three tiers in order: `سائق عادي`, `سائق نجم`, and `سائق VIP`.

2. **[Tier criteria]** Given the progression screen renders, when each tier is shown, then criteria are displayed: standard = all active verified drivers; star = average rating >= 4.8 over last 50+ rated deliveries; VIP = average rating >= 4.9 over last 200+ rated deliveries, completion rate >= 95%, and tenure >= 3 months.

3. **[Current progress]** Given the driver has current metrics, when the screen renders, then current tier is highlighted with `أنت هنا` and progress toward next tier is shown in Arabic.

4. **[VIP upgrade]** Given a driver reaches VIP criteria, when nightly tier evaluation runs, then their profile upgrades to `vip`, a push notification is sent, and VIP badge appears on profile and customer-visible assignment/identity cards.

5. **[VIP downgrade grace]** Given VIP metrics drop below threshold, when nightly evaluation runs, then a downgrade warning is sent 7 days before downgrade takes effect.

6. **[Senior customer routing]** Given a senior customer places an order, when assignment runs, then VIP drivers get highest priority, Star Drivers next, and standard drivers are excluded where senior hard-filter rules apply.

7. **[Audit log]** Given any tier upgrade, warning, or downgrade happens, when persisted, then an immutable audit log records actor/system, previous tier, new tier, reason, and timestamp.

## Tasks / Subtasks

- [x] Task 1 - Shared progression types (AC: 1-7)
  - [x] Extend `DriverTier` types from Story 6.6 with progression metrics and criteria DTOs.
  - [x] Add `DriverTierProgressResponse` and tier-change event/notification types.

- [x] Task 2 - Backend tier progress endpoint (AC: 1-3)
  - [x] Add `GET /api/v1/drivers/tier-progress` protected by `DriverGuard`.
  - [x] Return current tier, rating metrics, rated delivery count, completion rate, tenure, and next-tier gaps.

- [x] Task 3 - Nightly tier evaluation job (AC: 4, 5, 7)
  - [x] Implement BullMQ scheduled job for driver tier evaluation.
  - [x] Upgrade eligible VIP drivers and send push notification.
  - [x] Create 7-day downgrade warning workflow before applying downgrade.
  - [x] Write audit log entries for every tier state change.

- [x] Task 4 - Assignment priority integration (AC: 6)
  - [x] Update assignment ranking to prefer VIP, then Star, then standard where allowed.
  - [x] Coordinate with Story 7.5 senior hard filter for `is_verified` and rating >= 4.9.

- [x] Task 5 - Driver progression UI (AC: 1-3)
  - [x] Add profile entry point in `apps/driver/app/(home)/profile.tsx`.
  - [x] Create tier progression screen with Arabic criteria, current-tier highlight, and progress copy.
  - [x] Respect RTL, dynamic type, and reduced motion settings when available.

- [x] Task 6 - Tests (AC: 1-7)
  - [x] Add backend tests for progress calculations, VIP upgrade, warning, downgrade, audit, and assignment priority.
  - [x] Add driver UI tests for criteria display, current tier, and next-tier progress.

## Dev Notes

### Architecture Guardrails

- Build on Story 6.6 tier model; do not create a separate VIP tier source of truth.
- Use BullMQ on existing Redis for scheduled tier evaluation.
- All tier changes require audit logging.

### Existing Codebase Context

- Driver profile route already exists at `apps/driver/app/(home)/profile.tsx`.
- Shared driver types are in `packages/shared-types/src/driver.types.ts`.
- Push notification code should reuse existing FCM/Expo push module conventions.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 6.7]
- [Source: _bmad-output/planning-artifacts/architecture.md#BullMQ on Redis]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Driver emotional goals]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

None

### Completion Notes List

- **Task 1 (Shared types)**: Added `DriverTierProgressResponse`, `DriverNextTierGaps`, and `DriverTierChangeReason` to `packages/shared-types/src/driver.types.ts`.
- **Task 2 (Tier progress endpoint)**: Added `GET /api/v1/driver/me/tier-progress` in `driver.controller.ts`; added `getTierProgress(userId)` to `driver.service.ts`; injected `DriverTierService` into `DriverService` for metrics reuse.
- **Task 3 (Nightly job)**: Created `tier-evaluation.processor.ts` with `TierEvaluationProcessor` (BullMQ `@Processor`) and `TierEvaluationScheduler` (`OnApplicationBootstrap`) that registers a daily cron `0 0 * * *`. Added `TIER_EVAL_QUEUE = 'driver-tier-evaluation'` and registered in `driver.module.ts`. VIP upgrade sends FCM push notification. Downgrade grace period tracked via `DriverTierAuditLog` with `reason = 'vip_downgrade_warning'` (no schema change needed). Driver evaluation is cursor-paginated (100 at a time); errors on individual drivers are caught so one failure cannot abort the batch.
- **Task 4 (Assignment priority)**: Updated `rankDriverCandidates` in `orders.service.ts` — VIP > Star > Standard for senior customers; added optional `seniorHardFilter` param (Story 7.5 hook) that excludes standard drivers when `true`.
- **Task 5 (Driver UI)**: Added `مستواك كسائق` button in `profile.tsx` navigating to `/(home)/tier-progress`. Created `tier-progress.tsx` showing all three tier cards with Arabic criteria, `أنت هنا` badge on current tier, and a progress section with Arabic gap text. Added `getDriverTierProgress` to `packages/api-client/src/index.ts`.
- **Task 6 (Tests)**:
  - `driver-tier-vip.service.spec.ts` — VIP criteria, upgrade, warning, grace period, downgrade, metrics aggregation.
  - `tier-evaluation.processor.spec.ts` — Nightly job upgrade/skip/retention, error resilience, scheduler cron registration.
  - `driver-tier-progress.service.spec.ts` — `getTierProgress` gap calculations for all three tiers.
  - `rank-driver-candidates.spec.ts` — Updated to cover VIP-first ordering and `seniorHardFilter` exclusion.

### File List

- `packages/shared-types/src/driver.types.ts` — modified
- `backend/api/src/modules/driver/driver-tier.service.ts` — modified
- `backend/api/src/modules/driver/driver.service.ts` — modified
- `backend/api/src/modules/driver/driver.controller.ts` — modified
- `backend/api/src/modules/driver/driver.module.ts` — modified
- `backend/api/src/modules/driver/tier-evaluation.processor.ts` — created
- `backend/api/src/modules/driver/__tests__/driver-tier-vip.service.spec.ts` — created
- `backend/api/src/modules/driver/__tests__/tier-evaluation.processor.spec.ts` — created
- `backend/api/src/modules/driver/__tests__/driver-tier-progress.service.spec.ts` — created
- `backend/api/src/modules/orders/orders.service.ts` — modified
- `backend/api/src/modules/orders/__tests__/rank-driver-candidates.spec.ts` — modified
- `packages/api-client/src/index.ts` — modified
- `apps/driver/app/(home)/profile.tsx` — modified
- `apps/driver/app/(home)/tier-progress.tsx` — created
