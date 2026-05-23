# Story 6.2: Per-Merchant Pickup Confirmation

Status: done
@@Status: done

## Story

As a driver,
I want to confirm each merchant pickup individually,
So that the system tracks exactly which items are in transit and merchants get notified.

## Acceptance Criteria

1. **[Individual pickup action]** Given a driver arrives at a merchant pickup stop, when they tap `استلمت من التاجر`, then that stop is marked picked up via `POST /api/v1/orders/:id/pickup` or an equivalent per-stop endpoint.

2. **[No bulk confirm]** Given a batch has multiple merchant pickups, when the driver confirms one stop, then only that merchant stop is updated and the remaining stops stay pending.

3. **[Order status transition]** Given all required merchant pickups for an order are confirmed, when the last pickup succeeds, then order status transitions to `picked_up` and status history records the transition.

4. **[Merchant and customer updates]** Given pickup succeeds, when the backend persists it, then the merchant order leaves active pickup queues and the customer receives `طلبك في الطريق إليك`.

5. **[Route card update]** Given pickup succeeds, when the driver returns to the route card, then completed stops are visually marked and the next stop becomes primary.

## Tasks / Subtasks

- [ ] Task 1 - Shared pickup types (AC: 1, 2, 5)
  - [ ] Add `PickupStopStatus`, `PickupConfirmationRequest`, and `PickupConfirmationResponse` to shared types.
  - [ ] Model per-merchant stop IDs separately from order IDs if the backend schema supports it.
@@- [x] Task 1 - Shared pickup types (AC: 1, 2, 5)
@@  - [x] Add `PickupStopStatus`, `PickupConfirmationRequest`, and `PickupConfirmationResponse` to shared types.
@@  - [x] Model per-merchant stop IDs separately from order IDs if the backend schema supports it.

- [ ] Task 2 - Backend pickup endpoint (AC: 1, 2, 3, 4)
  - [ ] Add pickup confirmation endpoint protected by `DriverGuard`.
  - [ ] Validate assigned driver, stop ownership, stop sequence rules, and current order status.
  - [ ] Persist per-stop pickup status and only transition order to `picked_up` when all pickup stops are complete.
  - [ ] Write `order_status_history` entry when order status changes.
@@- [x] Task 2 - Backend pickup endpoint (AC: 1, 2, 3, 4)
@@  - [x] Add pickup confirmation endpoint protected by `DriverGuard`.
@@  - [x] Validate assigned driver, stop ownership, stop sequence rules, and current order status.
@@  - [x] Persist per-stop pickup status and only transition order to `picked_up` when all pickup stops are complete.
@@  - [x] Write `order_status_history` entry when order status changes.

- [ ] Task 3 - Notifications and queues (AC: 4)
  - [ ] Remove/update the order in merchant active queues after pickup.
  - [ ] Emit `order:status_changed` and/or send push notification to the customer.
  - [ ] Keep notification payload Arabic and structured for the customer app tracker.
@@- [x] Task 3 - Notifications and queues (AC: 4)
@@  - [x] Remove/update the order in merchant active queues after pickup.
@@  - [x] Emit `order:status_changed` and/or send push notification to the customer.
@@  - [x] Keep notification payload Arabic and structured for the customer app tracker.

- [ ] Task 4 - Driver app route interaction (AC: 1, 2, 5)
  - [ ] Update `DriverRouteCard` to show stop-level CTA, loading state, completed state, and next-stop emphasis.
  - [ ] Prevent tapping future stops if sequence enforcement is required.
  - [ ] Show concise Arabic error copy on failed confirmation.
@@- [x] Task 4 - Driver app route interaction (AC: 1, 2, 5)
@@  - [x] Update `DriverRouteCard` to show stop-level CTA, loading state, completed state, and next-stop emphasis.
@@  - [x] Prevent tapping future stops if sequence enforcement is required.
@@  - [x] Show concise Arabic error copy on failed confirmation.

- [ ] Task 5 - Tests (AC: 1-5)
  - [ ] Add backend tests for single-stop pickup, multi-stop partial pickup, final pickup status transition, wrong driver rejection, and invalid state rejection.
  - [ ] Add driver UI tests for completed/remaining stop rendering.
  - [ ] Add notification/event payload tests.
@@- [x] Task 5 - Tests (AC: 1-5)
@@  - [x] Add backend tests for single-stop pickup, multi-stop partial pickup, final pickup status transition, wrong driver rejection, and invalid state rejection.
@@  - [x] Add driver UI tests for completed/remaining stop rendering.
@@  - [x] Add notification/event payload tests.

## Dev Notes

### Architecture Guardrails

- Preserve the order state machine; do not set `delivered` or customer-complete states from pickup actions.
- Use REST for pickup mutation and Socket.IO/push only for notifying interested parties.
- Record auditable status transitions in `order_status_history`.

### Existing Codebase Context

- Story 6.1 creates the assignment and route display this story extends.
- Existing order tracking from Story 4.5 should consume `order:status_changed` rather than a new customer event name.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 6.2]
- [Source: _bmad-output/planning-artifacts/architecture.md#Order Lifecycle]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#DriverRouteCard]

## Dev Agent Record

### Agent Model Used

GitHub Copilot
@@
@@Claude Sonnet 4.6

### Debug Log References

### Completion Notes List
@@
@@- Added `OrderPickupStop` Prisma model with unique constraint `(orderId, merchantId)` and migration `20260425000000_add_order_pickup_stops`.
@@- Fixed Story 6.1 regression: `assignDriver()` no longer prematurely sets order to `picked_up`; instead creates `OrderPickupStop` records and leaves status as `ready`.
@@- `confirmMerchantPickup()` in `orders.service.ts` validates driver ownership, order status, stop existence, and idempotency (ConflictException if already confirmed).
@@- Last-stop confirmation triggers transaction to set `picked_up`, writes `order_status_history`, sends FCM push to customer ("طلبك في الطريق إليك"), and emits `PickupStopUpdatedEvent` via gateway stub.
@@- `DriverRouteCard` fully rewritten with per-stop `استلمت` CTA, loading spinner, checkmark for confirmed stops, next-stop border emphasis, and per-stop error display.
@@- `route.tsx` wires `handleConfirmPickup` callback with `loadingMerchantIds`, `confirmedMerchantIds`, and `stopErrors` state.
@@- Socket.IO gateway stub added (`emitPickupStopUpdated`) — live WebSocket delivery pending Socket.IO package installation.

### File List
@@
@@- `backend/api/prisma/schema.prisma`
@@- `backend/api/prisma/migrations/20260425000000_add_order_pickup_stops/migration.sql`
@@- `packages/shared-types/src/driver.types.ts`
@@- `packages/shared-types/src/events.types.ts`
@@- `packages/shared-types/src/index.ts`
@@- `packages/api-client/src/index.ts`
@@- `backend/api/src/modules/orders/orders.service.ts`
@@- `backend/api/src/modules/orders/orders.gateway.ts`
@@- `backend/api/src/modules/orders/dto/confirm-pickup.dto.ts`
@@- `backend/api/src/modules/orders/orders.controller.ts`
@@- `apps/driver/components/DriverRouteCard.tsx`
@@- `apps/driver/app/(home)/route.tsx`
@@- `backend/api/src/modules/orders/__tests__/confirm-pickup.service.spec.ts`
@@- `apps/driver/__tests__/DriverRouteCard.spec.tsx`
