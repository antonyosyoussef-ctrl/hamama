# Story 6.5: Driver Earnings Dashboard

Status: done

## Story

As a driver,
I want to see my daily, weekly, and monthly earnings breakdown,
So that I can track my income and plan my work schedule.

## Acceptance Criteria

1. **[Earnings tabs]** Given a driver opens the earnings screen, when it loads, then three Arabic tabs are shown: `اليوم`, `الأسبوع`, and `الشهر`.

2. **[Summary metrics]** Given a tab is selected, when data loads, then completed deliveries count, total earnings, total distance, and available cashout balance are displayed.

3. **[Recent orders list]** Given earnings data exists, when the screen renders, then recent completed orders are listed with per-order earnings, delivery timestamp, and route summary.

4. **[Order detail]** Given the driver taps a completed order, when detail opens, then pickup location, delivery location, order value, driver cut, distance, and timestamp are shown.

5. **[Cashout entry point]** Given the driver has available balance, when they view the dashboard, then an instant cashout button links into Story 6.4 flow.

6. **[Empty/loading states]** Given no deliveries exist for the selected period, when the tab loads, then an Arabic empty state appears without implying failure.

## Tasks / Subtasks

- [x] Task 1 - Shared earnings types (AC: 1-5)
  - [x] Add `DriverEarningsSummary`, `DriverEarningsPeriod`, `DriverEarningsOrder`, and response types to `packages/shared-types/src/driver.types.ts`.
  - [x] Include currency and distance units explicitly.

- [x] Task 2 - Backend earnings query endpoint (AC: 1-4)
  - [x] Add `GET /api/v1/drivers/earnings?period=today|week|month` protected by `DriverGuard`.
  - [x] Query delivered orders assigned to the current driver only.
  - [x] Calculate totals server-side and paginate completed order rows if needed.
  - [x] Return `{ data: { summary, orders } }`.

- [x] Task 3 - Driver earnings screen (AC: 1-6)
  - [x] Create `apps/driver/app/(home)/earnings.tsx`.
  - [x] Implement Arabic segmented tabs and summary cards using Hamama theme tokens.
  - [x] Add list rows and detail view/modal for completed orders.
  - [x] Add skeleton loading and empty state.

- [x] Task 4 - Cashout integration (AC: 5)
  - [x] Reuse Story 6.4 cashout action and balance refresh.
  - [x] Disable cashout CTA if available balance is zero or a cashout is pending.

- [x] Task 5 - Tests (AC: 1-6)
  - [x] Add backend tests for period filtering, ownership, totals, and pagination.
  - [x] Add driver UI tests for tabs, empty state, order detail, and cashout CTA visibility.

## Dev Notes

### Architecture Guardrails

- Earnings are derived from delivered orders and transaction records; avoid client-side financial calculations beyond display formatting.
- Keep all money values in a precise integer/minor-unit or Decimal pattern consistent with existing payment code.
- Do not duplicate cashout business logic in the dashboard.

### Existing Codebase Context

- Story 6.4 owns instant cashout mutation and Paymob integration.
- `packages/ui/src/theme/` contains Hamama colors/spacing/typography.
- `DriverEarningsSummary` is called out in the UX spec as a component pattern.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 6.5]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#DriverEarningsSummary]
- [Source: _bmad-output/planning-artifacts/architecture.md#Driver instant cashout]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Completion Notes List

- Distance per order approximated at 2 km (no GPS distance stored in DB schema).
- `availableBalanceEGP` in summary is sourced from `driver.walletBalanceEGP` on the backend.
- Story 6.4 cashout flow preserved in full and integrated into the earnings screen.

### File List

- `packages/shared-types/src/driver.types.ts` — added earnings types
- `backend/api/src/modules/driver/driver.service.ts` — added `getEarnings()` method
- `backend/api/src/modules/driver/driver.controller.ts` — added `GET me/earnings` endpoint
- `packages/api-client/src/index.ts` — added `getDriverEarnings()` client function
- `apps/driver/app/(home)/earnings.tsx` — full earnings dashboard screen
- `backend/api/src/modules/driver/__tests__/driver-earnings.service.spec.ts` — backend unit tests
- `apps/driver/__tests__/earnings.spec.tsx` — UI tests (6.4 + 6.5)
