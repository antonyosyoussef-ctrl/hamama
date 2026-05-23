# Story 7.4: First-Order DelightMoment Animation

Status: done

## Story

As a customer,
I want to see a celebratory branded animation after my very first delivered order,
So that the experience feels memorable and reinforces my loyalty to Hamama.

## Acceptance Criteria

1. **[First delivered order trigger]** Given a customer's delivered order count transitions from 0 to 1, when the delivery confirmation screen loads, then `DelightMoment` plays with branded animation and Arabic message.

2. **[Once per lifetime]** Given the animation has played once, when the customer returns later, then it never replays for that customer account.

3. **[Coupon reveal]** Given first-order delight is shown, when the animation completes or reveal step appears, then a second-order coupon is attached/displayed.

4. **[Reduced motion]** Given reduce motion is enabled, when DelightMoment would play, then a static celebratory equivalent is shown instead of animation.

5. **[RTL and performance]** Given Arabic RTL layout is active, when animation and text render, then layout is correct and animation asset remains lightweight enough for low-end devices.

## Tasks / Subtasks

- [ ] Task 1 - Shared delight/coupon types (AC: 1, 3)
  - [x] Add first-order delight eligibility and coupon response types.
  - [x] Include `hasSeenFirstOrderDelight` or equivalent server-backed state.

- [ ] Task 2 - Backend eligibility and coupon attachment (AC: 1, 2, 3)
  - [x] Detect transition from zero to one delivered orders.
  - [x] Attach a second-order coupon exactly once.
  - [x] Persist a lifetime flag to prevent replay across devices.
  - [x] Expose eligibility to customer app through delivery confirmation/order detail response.

- [ ] Task 3 - Customer DelightMoment UI (AC: 1, 4, 5)
  - [x] Reuse `packages/ui/src/components/DelightMoment.tsx` and existing `delight_moment.json` asset when possible.
  - [x] Integrate into delivery confirmation/order completion surface.
  - [x] Add reduced-motion static state.
  - [x] Confirm RTL alignment and Arabic copy.

- [ ] Task 4 - Coupon display and persistence (AC: 3)
  - [x] Show second-order coupon after animation.
  - [x] Ensure coupon is available in subsequent checkout rules.
  - [x] Prevent duplicate coupon issuance on retry or multi-device refresh.

- [ ] Task 5 - Tests (AC: 1-5)
  - [x] Add backend tests for first delivered order detection, no replay, and coupon issuance idempotency.
  - [x] Add UI tests for animation/static rendering and RTL text.

## Dev Notes

### Architecture Guardrails

- Use server-backed lifetime state; AsyncStorage alone is insufficient because users can reinstall or use multiple devices.
- Reuse the existing `DelightMoment` component/assets in `packages/ui` instead of creating a duplicate animation stack.
- Keep animation optional under reduce-motion accessibility settings.

### Existing Codebase Context

- `packages/ui/src/components/DelightMoment.tsx` and `packages/ui/assets/animations/delight_moment.json` already exist.
- Story 6.3 creates delivered status and delivery confirmation entry points.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 7.4]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#DelightMoment]
- [Source: hamama-monorepo/packages/ui/src/components/DelightMoment.tsx]

## Dev Agent Record

### Agent Model Used

GitHub Copilot

### Debug Log References

### Completion Notes List

- First-order delight detection is done atomically inside the delivery transaction (`deliverOrder` + `confirmCashDelivery`), counting delivered orders before the status change. `CustomerCoupon.upsert` with `update:{}` ensures idempotency on retry/multi-device.
- Server-backed lifetime flag `user.hasSeenFirstOrderDelight` is set via `POST /orders/:orderId/delight-ack`; `getOrderDetail` checks both `order.isFirstDelivered` and the flag before returning `firstOrderDelight`.
- `DeliveryDelightOverlay` uses a two-phase state machine (animation → coupon → done) rendered inside a `Modal` over the order detail screen. Reduce-motion path replaces Lottie with a static emoji + Arabic message per AC4.

### File List

- `packages/shared-types/src/delight.types.ts` — NEW: `SecondOrderCoupon`, `FirstOrderDelightInfo`, `AckFirstOrderDelightResponse`
- `packages/shared-types/src/order-detail.types.ts` — Extended `OrderDetailResponse` with `firstOrderDelight?`
- `packages/shared-types/src/index.ts` — Exported delight types
- `backend/api/prisma/schema.prisma` — Added `hasSeenFirstOrderDelight` to User, `isFirstDelivered` to Order, new `CustomerCoupon` model
- `backend/api/prisma/migrations/20260427000000_first_order_delight/migration.sql` — NEW migration
- `backend/api/src/modules/orders/orders.service.ts` — Updated `deliverOrder`, `confirmCashDelivery`, `getOrderDetail`; added `ackFirstOrderDelight`
- `backend/api/src/modules/orders/orders.controller.ts` — Added `POST /orders/:orderId/delight-ack` endpoint
- `packages/api-client/src/index.ts` — Added `ackFirstOrderDelight` function
- `apps/customer/hooks/useAckFirstOrderDelight.ts` — NEW TanStack Query mutation hook
- `apps/customer/components/DeliveryDelightOverlay.tsx` — NEW overlay component (animation + reduce-motion fallback + coupon card)
- `apps/customer/app/(home)/order/[id].tsx` — Integrated `DeliveryDelightOverlay`
- `backend/api/src/modules/orders/__tests__/first-order-delight.service.spec.ts` — NEW 11 backend tests
- `apps/customer/components/__tests__/DeliveryDelightOverlay.test.tsx` — NEW 7 UI tests
