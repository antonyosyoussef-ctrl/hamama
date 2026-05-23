# Story 7.1: Driver Identity Card Before Arrival

Status: done

## Story

As a customer,
I want to see my driver's name, photo, and Star Driver badge before they arrive,
So that I feel safe and can identify them at my door.

## Acceptance Criteria

1. **[Driver identity card]** Given an order is `picked_up` and a driver is en route, when the customer opens order tracking, then a driver identity card shows driver first name, profile photo, vehicle description, rating, and Star/VIP badge when applicable.

2. **[Masked call]** Given a driver is assigned, when the customer taps `اتصل بالسائق`, then the call uses the platform's masked contact mechanism or a safe fallback that does not expose the driver's real phone number.

3. **[Default avatar]** Given the driver has no uploaded profile photo, when the identity card renders, then a default avatar with the driver's first initial appears with no broken image state.

4. **[Privacy and role safety]** Given customer app requests driver identity, when the backend responds, then only customer-safe fields are returned; National ID, full phone number, and private documents are never included.

5. **[Tracking integration]** Given order status changes from assigned to picked up, when the customer tracker updates, then driver identity appears without requiring app restart.

## Tasks / Subtasks

- [x] Task 1 - Shared driver identity types (AC: 1, 3, 4)
  - [x] Add `CustomerDriverIdentity`, `DriverBadge`, and related fields to `packages/shared-types/src/tracking.types.ts` or `driver.types.ts`.
  - [x] Ensure badge type aligns with Story 6.6 and Story 6.7 tier values.

- [x] Task 2 - Backend tracking response (AC: 1, 4, 5)
  - [x] Extend order tracking/detail endpoint to include customer-safe driver identity once order is assigned/picked up.
  - [x] Protect endpoint with `CustomerGuard` and verify order ownership.
  - [x] Add default/null-safe values for missing photo or vehicle description.

- [x] Task 3 - Masked call integration (AC: 2)
  - [x] Define backend endpoint or deep-link behavior for masked calls.
  - [x] Do not expose driver phone number to the customer app.
  - [x] Add fallback Arabic error copy if masked call is not configured for MVP.

- [x] Task 4 - Customer app identity card UI (AC: 1, 3, 5)
  - [x] Create `apps/customer/components/DriverIdentityCard.tsx`.
  - [x] Integrate it into existing order tracking screen from Story 4.5.
  - [x] Render badges, default avatar, call action, loading, and missing-data states.

- [x] Task 5 - Tests (AC: 1-5)
  - [x] Add backend tests for ownership, safe fields, badge data, and missing photo.
  - [x] Add customer component tests for default avatar, badge rendering, and masked call action.

## Dev Notes

### Architecture Guardrails

- Trust is visible, but private driver data must stay private.
- Reuse existing order tracking infrastructure and `order:status_changed` updates.
- Badge values should come from backend tier evaluation, not client-side calculations.

### Existing Codebase Context

- Customer order tracking components exist under `apps/customer/components/` and Story 4.5 artifacts.
- Driver tier fields are introduced by Stories 6.6 and 6.7; code should degrade gracefully if backend field is absent during incremental development.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 7.1]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Trust is visible]
- [Source: _bmad-output/planning-artifacts/architecture.md#Order status tracking]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

e25b6ad4-5c0e-40f7-80d4-bc25e4003b87

### Completion Notes List

- Extended `CustomerDriverIdentityCard` in `driver.types.ts` with `firstName`, `vehicleDescription`, `rating` fields; `badge` is now `StarDriverBadge | null` for standard-tier drivers.
- Replaced the flat stubs (`driverName`, `driverPhoto`, `driverTier`, `driverBadge`) in `OrderTrackingResponse` with a single `driverIdentity: CustomerDriverIdentityCard | null` nested object. Added `CallDriverResponse` type.
- Added `firstName`, `vehicleDescription`, `profilePhotoUrl`, `avgRating` columns to the `drivers` table via migration `20260425500000_add_driver_identity_fields`.
- `getOrderTracking` now joins the driver relation and returns all customer-safe fields; phone/NID/selfieUrl are never selected. Badge is null for standard-tier.
- Added `GET /api/v1/orders/:orderId/call-driver` endpoint (`getCallDriverInfo`). Returns a masked display string (e.g. `010****5678`) and `fallback: true` for MVP — no VoIP relay is implemented; a fallback note in Arabic is returned.
- `maskDriverPhone` helper defined in `orders.service.ts` (first 3 + last 4 digits).
- Created `apps/customer/components/DriverIdentityCard.tsx` with default avatar (first initial), star/VIP badge pills, star-rating row, and call button (44dp touch target).
- Added `useCallDriver` hook (`apps/customer/hooks/useCallDriver.ts`) using lazy query (`enabled: false`). Call button triggers `fetchCallInfo()` then shows fallback alert.
- `DriverIdentityCard` integrated into `apps/customer/app/(home)/order/[id].tsx`; card is conditionally rendered when `tracking.driverIdentity` is non-null (AC5: no restart required).
- `getCallDriverInfo` exported from `@hamama/api-client`.
- Backend tests extended in `orders.tracking.service.spec.ts`: driverIdentity population, badge tier, default avatar (null photoUrl), privacy fields absent, masked-call masking, fallback=true, ownership 404.
- Frontend tests in `DriverIdentityCard.test.tsx`: full render, default avatar, error fallback, badge tiers, call button disabled state, rating visibility.

### File List

- `packages/shared-types/src/driver.types.ts`
- `packages/shared-types/src/tracking.types.ts`
- `packages/shared-types/src/index.ts`
- `backend/api/prisma/schema.prisma`
- `backend/api/prisma/migrations/20260425500000_add_driver_identity_fields/migration.sql`
- `backend/api/src/modules/orders/orders.service.ts`
- `backend/api/src/modules/orders/orders.controller.ts`
- `backend/api/src/modules/orders/__tests__/orders.tracking.service.spec.ts`
- `packages/api-client/src/index.ts`
- `apps/customer/components/DriverIdentityCard.tsx`
- `apps/customer/components/__tests__/DriverIdentityCard.test.tsx`
- `apps/customer/hooks/useCallDriver.ts`
- `apps/customer/app/(home)/order/[id].tsx`
