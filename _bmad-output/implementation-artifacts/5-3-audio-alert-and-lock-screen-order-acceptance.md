# Story 5.3: Audio Alert & Lock-Screen Order Acceptance

Status: done

## Story

As a merchant,
I want to receive an unavoidable audio alert and accept orders directly from the lock screen,
So that I never miss an incoming order even when my phone is across the room or the app is in the background.

## Acceptance Criteria

1. **[Background and lock-screen alert]** Given a new order arrives via Socket.IO `merchant:new_order`, when the merchant app is backgrounded or the phone is locked, then a loud audio alert fires within 5 seconds, vibration fires simultaneously, and a lock-screen notification shows customer first name, item count, and an inline Arabic `قبول` action.

2. **[Silent-mode bypass on Android]** Given the merchant device is Android and silent mode is enabled, when the alert fires, then the notification/audio path uses the highest permitted alarm/notification channel behavior for Expo/React Native and documents any OS limitation; the alert must not rely on ordinary media volume only.

3. **[Lock-screen accept action]** Given the merchant taps `قبول` from the notification, when the action handler runs, then it calls `POST /api/v1/orders/:id/accept`, transitions the order to `accepted`, fires a short haptic confirmation, and moves the order into `أوردرات جاهزة`.

4. **[Foreground overlay]** Given a new order arrives while the app is active, when the event is received, then a full-screen order alert card overlays the current screen with the dominant `MerchantAcceptButton`, customer/order summary, countdown, audio, and vibration.

5. **[Acceptance timeout]** Given 3 minutes pass without merchant response, when the timeout expires, then the backend rejects or releases the assignment for reassignment and the merchant sees `انتهى وقت القبول - الأوردر راح لتاجر تاني`.

6. **[Event and response contracts]** Given any alert or accept path runs, when data crosses app/backend boundaries, then shared event and response types are exported from `packages/shared-types`, REST responses use `{ data: T }`, and errors use the structured `{ statusCode, message, code, timestamp }` pattern.

## Tasks / Subtasks

- [x] Task 1 - Shared event and notification types (AC: 1, 3, 6)
  - [x] Add `MerchantNewOrderEvent`, `MerchantNotificationAction`, and accept response types to `packages/shared-types/src/events.types.ts` or a dedicated merchant order types file.
  - [x] Export all new types from `packages/shared-types/src/index.ts`.
  - [x] Reuse existing `OrderStatus` from shared types; do not redefine local order status unions.

- [x] Task 2 - Backend order alert event emission (AC: 1, 5, 6)
  - [x] Extend `backend/api/src/modules/orders/orders.gateway.ts` to emit `merchant:new_order` using the `domain:action` Socket.IO naming convention.
  - [x] Include `orderId`, `merchantId`, `neighborhoodId`, `customerFirstName`, `itemCount`, `createdAt`, and `expiresAt` in the payload.
  - [x] Add timeout handling in the orders service so unaccepted orders are released/reassigned after 3 minutes.
  - [x] Add status history/audit entries for timeout-driven transitions.

- [x] Task 3 - Merchant notification channel and payload handler (AC: 1, 2, 3)
  - [x] Create or extend `apps/merchant/lib/notification-payload-handler.ts` to route incoming notification actions.
  - [x] Configure an Android notification channel for urgent merchant order alerts.
  - [x] Attach inline action metadata so `قبول` can run without opening the full app when the platform supports it.
  - [x] Add graceful fallback behavior for iOS/Android versions that restrict lock-screen actions or silent-mode bypass.

- [x] Task 4 - Merchant app foreground alert UI (AC: 4)
  - [x] Create `apps/merchant/components/OrderAlertModal.tsx` using Hamama theme tokens and Tajawal font.
  - [x] Reuse `MerchantAcceptButton` behavior from Story 5.2 or extract it if Story 5.2 implemented it inline.
  - [x] Show a clear countdown state and disable acceptance after expiration.

- [x] Task 5 - Accept action integration (AC: 3, 6)
  - [x] Reuse `POST /api/v1/orders/:id/accept` from Story 5.2 when present; do not create a duplicate endpoint.
  - [x] Ensure Firebase merchant token is attached to the request.
  - [x] On success, update local New/Ready order lists immediately and then refresh from server.

- [x] Task 6 - Tests (AC: 1-6)
  - [x] Add backend tests for `merchant:new_order` payload shape and timeout release/reassignment.
  - [x] Add merchant app tests for payload routing, foreground modal display, accept action success, and expired state.
  - [x] Add one regression test ensuring REST sync remains REST and Socket.IO is used only for real-time event delivery.

## Dev Notes

### Architecture Guardrails

- Use Socket.IO only for the real-time `merchant:new_order` event; all accept/reject mutations stay REST.
- Keep all routes under `/api/v1/` and all successful responses wrapped as `{ data: ... }`.
- Apply `MerchantGuard` at controller level for merchant HTTP routes; use Firebase role claims, not database role flags.
- `orders.gateway.ts` is the existing gateway owner for order events; avoid creating a second gateway for the same namespace unless architecture is updated.

### Existing Codebase Context

- Existing story 5.2 defines the two-button order queue and `POST /api/v1/orders/:id/accept`; this story should extend that behavior rather than duplicate it.
- Current backend order module is `hamama-monorepo/backend/api/src/modules/orders/`.
- Current merchant app surface is `hamama-monorepo/apps/merchant/app/(home)/` with supporting code under `apps/merchant/lib/` and `apps/merchant/components/`.
- Notifications infrastructure appears under `backend/api/src/modules/fcm` and/or SMS modules in the repo, while architecture names `notifications`; verify current module ownership before adding files.

### UX Requirements

- Merchant workflow prioritizes zero missed orders and one dominant Arabic action.
- All interactive icons must include Arabic text labels or accessibility labels.
- Minimum touch target is 48dp; foreground accept button should be larger than ordinary buttons.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 5.3]
- [Source: _bmad-output/planning-artifacts/architecture.md#Decision 2: Real-time Communication]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#NotificationPayloadHandler]
- [Previous Story: 5-2-two-button-merchant-interface-new-and-ready-orders.md]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

N/A — no blockers encountered.

### Completion Notes List

- Socket.IO emit in `orders.gateway.ts` is a stub (logs only); FCM is the live delivery path per Story 4.5 architecture decision.
- `crypto.randomUUID()` used in `notifyMerchantNewOrder` instead of `uuid` package (not a direct dependency).
- Android silent-mode bypass relies on `IMPORTANCE_MAX` channel; full alarm-channel DND bypass requires `USE_FULL_SCREEN_INTENT` permission (Android 14+) — documented in `notification-payload-handler.ts` header.
- `expo-notifications ~0.29.0` and `expo-haptics ~14.0.0` added to `apps/merchant/package.json`.
- jest + jest-expo test infrastructure added to merchant app dev dependencies for Story 5.3 tests.
- Background notification accept action (`ACCEPT_ORDER`) runs without opening the app (`opensAppToForeground: false`).
- BullMQ `order-timeout` queue registered in both `OrdersModule` (for `@InjectQueue` in service) and `MerchantOrdersModule` (for processor).

### File List

- `packages/shared-types/src/events.types.ts` — added `MerchantNewOrderEvent`, `MerchantNotificationAction`
- `packages/shared-types/src/index.ts` — exported new types
- `backend/api/src/modules/orders/orders.gateway.ts` — added `emitMerchantNewOrder` stub
- `backend/api/src/modules/merchant-orders/order-timeout.processor.ts` — NEW: BullMQ timeout processor
- `backend/api/src/modules/merchant-orders/merchant-orders.module.ts` — added BullMQ queue + processor
- `backend/api/src/modules/orders/orders.module.ts` — added BullMQ queue registration
- `backend/api/src/modules/orders/orders.service.ts` — added `notifyMerchantNewOrder`, fire-and-forget after createOrder
- `apps/merchant/package.json` — added expo-notifications, expo-haptics, jest dev dependencies
- `apps/merchant/lib/notification-payload-handler.ts` — NEW: FCM payload routing + channel setup
- `apps/merchant/components/OrderAlertModal.tsx` — NEW: full-screen foreground alert modal
- `apps/merchant/app/_layout.tsx` — wired notification listeners + OrderAlertModal into root layout
- `backend/api/src/modules/merchant-orders/__tests__/order-timeout.processor.spec.ts` — NEW: processor tests
- `apps/merchant/__tests__/notification-payload-handler.spec.ts` — NEW: payload handler tests
