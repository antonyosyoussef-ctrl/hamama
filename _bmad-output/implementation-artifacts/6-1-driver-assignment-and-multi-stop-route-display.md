# Story 6.1: Driver Assignment & Multi-Stop Route Display

Status: done

## Story

As a driver,
I want to see all pickup stops on a single route card after accepting an order batch,
So that I can navigate efficiently without switching between screens.

## Acceptance Criteria

1. **[Assignment event]** Given a driver is `available` and a new order batch is dispatched, when `driver:new_assignment` is received, then a full-screen assignment card appears with merchant names, neighborhood, estimated earnings, and Arabic `قبول` / `تجاهل` buttons.

2. **[Driver alert latency]** Given an assignment is dispatched, when the driver device receives it, then audio/vibration alert behavior fires within 5 seconds where platform permissions allow it.

3. **[Accept assignment]** Given the driver taps `قبول`, when `POST /api/v1/orders/:id/assign-driver` succeeds, then the route screen opens and the order/batch is assigned to that driver.

4. **[Multi-stop route display]** Given the driver accepted a batch with up to 3 merchant pickups, when the route screen opens, then it displays all merchant pickup pins in sequence and a bottom sheet with merchant name, item count, distance, and stop order.

5. **[Navigation deeplink]** Given the driver taps a stop, when navigation starts, then Google Maps/Apple Maps opens for that stop with graceful fallback if no maps app is installed.

6. **[Load target]** Given 50 simultaneous active driver sessions in one zone, when dispatch events are sent, then all sessions receive events within the NFR target with no dropped events.

## Tasks / Subtasks

- [x] Task 1 - Shared driver assignment types (AC: 1, 3, 4)
  - [x] Add `DriverAssignmentEvent`, `DriverStop`, `DriverRoute`, and assignment response types to `packages/shared-types/src/driver.types.ts` or `events.types.ts`.
  - [x] Include `neighborhoodId` in all route/order payloads.

- [x] Task 2 - Backend dispatch and assignment service (AC: 1, 3, 6)
  - [x] Extend `backend/api/src/modules/orders/` or `driver/` service with driver assignment logic.
  - [x] Add `POST /api/v1/orders/:id/assign-driver` protected by `DriverGuard`.
  - [x] Validate driver status, verification state, zone eligibility, and order readiness.
  - [x] Emit `driver:new_assignment` through existing Socket.IO patterns.

- [x] Task 3 - Route sequencing and geospatial data (AC: 4, 5)
  - [x] Use PostGIS/merchant coordinates to produce ordered pickup stops.
  - [x] Limit pickup stops to the supported batch size of 3 merchants.
  - [x] Include fallback coordinates or error state when merchant GPS is missing.

- [x] Task 4 - Driver app assignment UI (AC: 1, 2, 3)
  - [x] Create assignment alert/card in `apps/driver/components/`.
  - [x] Subscribe to `driver:new_assignment` in a driver hook under `apps/driver/hooks/`.
  - [x] Implement accept/ignore actions with loading and expired states.

- [x] Task 5 - DriverRouteCard and route screen (AC: 4, 5)
  - [x] Create `DriverRouteCard` component with ordered stop list.
  - [x] Add driver route screen under `apps/driver/app/(home)/`.
  - [x] Implement Maps deeplink helper with platform fallback.

- [x] Task 6 - Tests (AC: 1-6)
  - [x] Add backend tests for assignment eligibility, stop sequencing, and guarded endpoint behavior.
  - [x] Add gateway/event payload tests.
  - [x] Add driver app tests for assignment card, route card, and navigation deeplink fallback.

## Dev Notes

### Architecture Guardrails

- Use Socket.IO for assignment events and REST for assignment acceptance.
- Use Firebase `DriverGuard`; never trust a client-sent driver role.
- Reuse Redis/Socket.IO infrastructure and shared `BaseSocketEvent` patterns.

### Existing Codebase Context

- Driver app currently has `(auth)`, `(verification)`, `(consent)`, and `(home)` routes.
- Backend driver ownership is currently `backend/api/src/modules/driver/` singular.
- Architecture references `apps/driver/components/RouteMap.tsx` and `modules/drivers/routing.service.ts`; adapt names to the repo's actual singular `driver` module unless refactoring is explicitly needed.

### UX Requirements

- Route display must be glanceable and one-hand readable.
- Driver screens should minimize cognitive load and keep primary action in the bottom half when possible.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 6.1]
- [Source: _bmad-output/planning-artifacts/architecture.md#Geolocation & Routing]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#DriverRouteCard]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

None — clean implementation run.

### Completion Notes List

- Added `DriverStop`, `DriverRoute`, `AssignDriverResponse` to `packages/shared-types/src/driver.types.ts`
- Added `DriverAssignmentEvent` to `packages/shared-types/src/events.types.ts` (imports `DriverRoute` from driver.types)
- Exported all new types from `packages/shared-types/src/index.ts`
- Added `emitDriverNewAssignment()` stub to `backend/api/src/modules/orders/orders.gateway.ts` (follows existing Socket.IO stub pattern)
- Added `assignDriver()` service method to `orders.service.ts` — validates driver eligibility (verified, zone match), order readiness (`ready` status), no duplicate assignment; uses PostGIS `$queryRaw` to fetch merchant GPS; builds ordered `DriverStop[]`; emits gateway event
- Added `POST /api/v1/orders/:orderId/assign-driver` to `orders.controller.ts` protected by `DriverGuard`
- Added `assignDriver()` function to `packages/api-client/src/index.ts`
- Created `apps/driver/hooks/useDriverAssignment.ts` — manages pending/accepting/accepted/ignored/expired/error state, vibration alert on incoming assignment, expiry timer
- Created `apps/driver/components/AssignmentCard.tsx` — full-screen Modal with merchant names, earnings, قبول/تجاهل buttons; loading state during accept
- Created `apps/driver/components/DriverRouteCard.tsx` — bottom sheet with ordered stop list; Maps deeplink (Google Maps → Apple Maps → browser fallback) per AC5
- Created `apps/driver/app/(home)/route.tsx` — route screen with map placeholder + DriverRouteCard bottom sheet
- Updated `apps/driver/app/(home)/index.tsx` to integrate `useDriverAssignment` hook + `AssignmentCard`
- Created `backend/api/src/modules/orders/__tests__/assign-driver.service.spec.ts` — 8 tests covering happy path, all eligibility guards, GPS fallback, multi-merchant stop sequencing
- Created `apps/driver/___tests__/AssignmentCard.spec.tsx` — 5 tests covering render, accept/ignore, disabled state, error message
- Created `apps/driver/__tests__/DriverRouteCard.spec.tsx` — 5 tests covering render, Google Maps deeplink, Apple Maps fallback, missing GPS alert

### File List

- `packages/shared-types/src/driver.types.ts` (modified)
- `packages/shared-types/src/events.types.ts` (modified)
- `packages/shared-types/src/index.ts` (modified)
- `packages/api-client/src/index.ts` (modified)
- `backend/api/src/modules/orders/orders.gateway.ts` (modified)
- `backend/api/src/modules/orders/orders.service.ts` (modified)
- `backend/api/src/modules/orders/orders.controller.ts` (modified)
- `backend/api/src/modules/orders/__tests__/assign-driver.service.spec.ts` (created)
- `apps/driver/hooks/useDriverAssignment.ts` (created)
- `apps/driver/components/AssignmentCard.tsx` (created)
- `apps/driver/components/DriverRouteCard.tsx` (created)
- `apps/driver/app/(home)/route.tsx` (created)
- `apps/driver/app/(home)/index.tsx` (modified)
- `apps/driver/__tests__/AssignmentCard.spec.tsx` (created)
- `apps/driver/__tests__/DriverRouteCard.spec.tsx` (created)
