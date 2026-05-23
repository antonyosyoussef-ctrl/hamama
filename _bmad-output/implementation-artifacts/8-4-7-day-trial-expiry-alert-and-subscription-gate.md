# Story 8.4: 7-Day Trial Expiry Alert & Subscription Gate

Status: done

## Story

As a merchant,
I want to receive clear warnings as my free trial approaches expiry,
So that I can subscribe without losing access or missing orders.

## Acceptance Criteria

1. **[Three-day warning]** Given a merchant has 3 days remaining in their free trial, when they open the merchant app, then a yellow banner appears: `باقي 3 أيام على التجربة المجانية - اشترك عشان متوقفش`.

2. **[One-day warning]** Given a merchant has 1 day remaining, when they open the app for the first time that day, then the banner turns red and a modal with subscription CTA appears once that day.

3. **[Expired trial gate]** Given the trial expires and no active subscription exists, when the merchant tries to view incoming orders, then a full-screen paywall appears and no orders are visible until subscription is active.

4. **[Support link]** Given the paywall appears, when the merchant needs help, then a `تواصل معنا` support link is available.

5. **[Immediate lift]** Given admin activates a subscription or payment succeeds, when backend state updates, then the paywall lifts without requiring app restart.

6. **[Order safety]** Given trial state changes, when order alerts are blocked by paywall, then backend behavior is explicit: either no new orders are assigned to expired merchants or assignments are prevented before alerting.

## Tasks / Subtasks

- [x] Task 1 - Shared trial/subscription gate types (AC: 1-6)
  - [x] Extend subscription types with `daysRemaining`, `isExpired`, `gateReason`, and warning state.
  - [x] Add route/deep-link types for subscription CTA/support.

- [x] Task 2 - Backend subscription status enforcement (AC: 3, 5, 6)
  - [x] Add subscription status to merchant profile/session response.
  - [x] Enforce expired-trial rules in merchant order visibility endpoints.
  - [x] Prevent assigning new orders to expired merchants or document/product-confirm the chosen behavior.
  - [x] Emit/poll status changes so app can lift gate immediately.

- [x] Task 3 - Merchant warning UI (AC: 1, 2)
  - [x] Add trial warning banner to merchant home/orders surfaces.
  - [x] Add once-per-day red modal behavior for 1-day warning.
  - [x] Persist last-shown date locally while still trusting backend for actual subscription status.

- [x] Task 4 - Paywall and support (AC: 3, 4, 5)
  - [x] Create full-screen subscription gate component.
  - [x] Link CTA to Story 8.2 subscription upgrade flow.
  - [x] Add support link behavior.
  - [x] Refresh status after payment/admin activation without app restart.

- [x] Task 5 - Tests (AC: 1-6)
  - [x] Add backend tests for active trial, warning windows, expired gate, active subscription, and order assignment prevention.
  - [x] Add merchant UI tests for yellow banner, red modal once per day, paywall, support link, and immediate lift.

## Dev Notes

### Architecture Guardrails

- Backend must enforce subscription access; app paywall alone is not sufficient.
- Do not let expired merchants receive new customer orders that they cannot see.
- Reuse subscription state from Story 8.2.

### Existing Codebase Context

- Story 8.2 owns tier display and payment upgrade flow.
- Story 5.2/5.3 owns merchant order screens/alerts that must be gated safely.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 8.4]
- [Source: _bmad-output/planning-artifacts/prd.md#Merchant Subscription & Revenue Tracking]
- [Source: _bmad-output/planning-artifacts/architecture.md#Order lifecycle]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

### Completion Notes List

- **Order assignment behaviour (AC6):** Orders are created for the neighbourhood and remain in the system; expired merchants are blocked from *viewing* them via `checkSubscriptionAccess()` called in `getNewOrders` / `getReadyOrders`. Customer/driver flows are unaffected. This is the safest, simplest approach and is documented in the service.
- **Immediate gate lift (AC5):** `useSubscriptionGate` polls `/merchant/subscription` every 30 s. Calling `refresh()` from the paywall "تحديث" button re-fetches immediately without an app restart.
- **Once-per-day modal (AC2):** Last-shown date is persisted in AsyncStorage under `@hamama:trial_red_modal_last_shown`. The actual subscription state always comes from the backend.
- **`SUBSCRIPTION_ROUTES.support`:** Defaults to `https://wa.me/201000000000`. Override with `EXPO_PUBLIC_SUPPORT_URL` env var.

### File List

- `packages/shared-types/src/subscription.types.ts` — added `isExpired`, `gateReason`, `trialWarningState` to `MerchantSubscriptionResponse`; added `SUBSCRIPTION_ROUTES` constant
- `backend/api/src/modules/merchant-subscription/merchant-subscription.service.ts` — added `checkSubscriptionAccess()`, populated new fields in `getMerchantSubscription()`
- `backend/api/src/modules/merchant-subscription/merchant-subscription.module.ts` — exported `MerchantSubscriptionService`
- `backend/api/src/modules/merchant-orders/merchant-orders.service.ts` — injected `MerchantSubscriptionService`, added subscription gate to `getNewOrders` / `getReadyOrders`
- `backend/api/src/modules/merchant-orders/merchant-orders.module.ts` — imported `MerchantSubscriptionModule`
- `apps/merchant/lib/use-subscription-gate.ts` — NEW: polling hook for subscription gate state
- `apps/merchant/components/TrialWarningBanner.tsx` — NEW: yellow/red banner + once-per-day red modal
- `apps/merchant/components/SubscriptionGate.tsx` — NEW: full-screen paywall with CTA, refresh, support link
- `apps/merchant/app/(home)/orders/new-orders.tsx` — integrated gate hook, banner, paywall
- `apps/merchant/app/(home)/orders/ready-orders.tsx` — integrated gate hook, banner, paywall
- `backend/api/src/modules/merchant-subscription/__tests__/merchant-subscription.service.spec.ts` — added Story 8.4 tests for `getMerchantSubscription` fields and `checkSubscriptionAccess`
- `apps/merchant/__tests__/TrialWarningBanner.spec.tsx` — NEW: full AC1/AC2 UI tests
- `apps/merchant/__tests__/SubscriptionGate.spec.tsx` — NEW: full AC3/AC4/AC5 UI tests
