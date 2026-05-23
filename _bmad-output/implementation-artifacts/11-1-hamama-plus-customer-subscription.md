# Story 11.1: Hamama Plus — Customer Monthly Subscription

Status: done

## Story

As a customer,
I want to subscribe to Hamama Plus for 99 EGP/month to get free unlimited delivery and a 10% discount on every order,
So that I save money on delivery fees and feel rewarded for my loyalty.

## Acceptance Criteria

1. **[Subscription screen]** Given a customer opens their profile, when they tap "حمامة بلس", then a screen shows the plan details: free unlimited delivery + 10% order discount + 99 EGP/month, with an "اشترك الآن" CTA.

2. **[Active subscription badge]** Given a customer has an active Hamama Plus subscription, when they view the profile or home screen, then a "حمامة بلس ✨" badge is visible with their renewal date.

3. **[Free delivery at checkout]** Given a customer with an active subscription places an order, when the checkout summary renders, then delivery fee shows as 0 EGP (crossed-out original fee shown).

4. **[10% discount at checkout]** Given a customer with an active subscription places an order, when the order total is calculated, then a 10% discount is automatically applied to the subtotal (stacks with or replaces referral coupon per business rule: referral wins if higher discount).

5. **[Payment via Paymob]** Given a customer taps "اشترك الآن", when the payment flow opens, then Paymob subscription checkout launches; on success the subscription is activated immediately.

6. **[Expired subscription]** Given a customer's subscription expires, when they open checkout, then the normal delivery fee and no discount are applied; the "حمامة بلس" screen shows "انتهى اشتراكك — جدد الآن".

7. **[Cancel subscription]** Given an active subscriber, when they tap "إلغاء الاشتراك", then a confirmation dialog appears; on confirm the subscription is marked to not renew (stays active until period end).

8. **[No double-stacking with trial]** Given a merchant subscription trial (Epic 8) — this is a CUSTOMER subscription and must not interfere with merchant logic.

## Tasks / Subtasks

- [ ] Task 1 — Shared types (AC: 1–7)
  - [ ] Add `CustomerSubscriptionStatus` enum: `active | expired | cancelled`
  - [ ] Add `CustomerSubscriptionPlan` type, `CustomerSubscriptionResponse` DTO
  - [ ] Export from `packages/shared-types/src/subscription.types.ts`

- [ ] Task 2 — DB schema: `CustomerSubscription` model (AC: 1–7)
  - [ ] Add to `backend/api/prisma/schema.prisma`:
    ```
    model CustomerSubscription {
      id          String   @id @default(uuid())
      userId      String   @unique
      user        User     @relation(fields: [userId], references: [id])
      status      String   // active | expired | cancelled
      startedAt   DateTime @default(now())
      expiresAt   DateTime
      autoRenew   Boolean  @default(true)
      paymobTxId  String?
      createdAt   DateTime @default(now())
      updatedAt   DateTime @updatedAt
    }
    ```
  - [ ] Run `pnpm prisma migrate dev --name add-customer-subscription`

- [ ] Task 3 — Backend: subscription module (AC: 1–7)
  - [ ] Create `backend/api/src/modules/customer-subscription/`
  - [ ] `GET /api/v1/customer/subscription` — return current status & expiry (CustomerGuard)
  - [ ] `POST /api/v1/customer/subscription/checkout` — initiate Paymob payment for 99 EGP (CustomerGuard)
  - [ ] `POST /api/v1/customer/subscription/webhook` — Paymob callback; activate subscription on success (IP + HMAC)
  - [ ] `PATCH /api/v1/customer/subscription/cancel` — set `autoRenew = false` (CustomerGuard)
  - [ ] Inject `CustomerSubscription` check in `OrdersService.createOrder()` for delivery fee waiver and 10% discount

- [ ] Task 4 — Customer app UI (AC: 1–6)
  - [ ] Create `apps/customer/app/(profile)/hamama-plus.tsx`
  - [ ] Show plan features, price, subscribe CTA, active badge, renewal date, cancel option
  - [ ] Modify `checkout.tsx`: show 0 EGP delivery + 10% discount row when subscription active
  - [ ] Add "حمامة بلس ✨" badge to `(profile)/index.tsx` header

- [ ] Task 5 — Tests (AC: 1–7)
  - [ ] Backend: `customer-subscription.service.spec.ts` — checkout initiation, webhook activation, delivery fee waiver, 10% discount, expiry, cancel
  - [ ] Customer app: `hamama-plus.spec.tsx` — plan display, subscribe flow, active badge, expired state, cancel dialog

## Dev Notes

### Architecture Guardrails
- Reuse existing Paymob module from `backend/api/src/modules/payments/`. Do NOT create a new Paymob integration.
- Apply discount in `OrdersService`, not in the frontend — server is source of truth for pricing.
- Business rule: if a referral coupon (15 EGP) gives more saving than 10% subscription discount, apply referral coupon; else apply subscription discount. Never stack both.
- `PAYMOB_SUBSCRIPTION_CUSTOMER_INTEGRATION_ID` env var for the recurring plan integration.

### Existing Codebase Context
- Paymob integration: `backend/api/src/modules/payments/`
- Merchant subscription already exists: `MerchantSubscriptionAuditLog` model — customer subscription is separate
- `CustomerGuard` (Firebase + customer role): already in `backend/api/src/modules/auth/`
- Checkout logic: `backend/api/src/modules/orders/orders.service.ts`

### References
- [Source: _bmad-output/planning-artifacts/prd.md#Phase 2]
- [Source: _bmad-output/brainstorming/brainstorming-session-2026-04-01-17-05.md#Cross-Pollination #64]

## Dev Agent Record

### Agent Model Used
Claude Sonnet 4.6

### Debug Log References
- Backend tests: 19/19 passing (customer-subscription.service.spec.ts)
- Frontend tests: 8/8 passing (hamama-plus.test.tsx)

### Completion Notes List
- Fixed discountPct display bug: `discountPct * 100` → `discountPct` (was showing 1000% instead of 10%)
- Renamed test file hamama-plus.spec.tsx → hamama-plus.test.tsx to match jest testMatch pattern
- Added Hamama Plus badge (AC2) to profile screen header with renewal date
- Fixed customer app jest environment: added NativeModules mock, @babel/runtime mapper, expo/virtual/env stub, @testing-library stub, react-test-renderer@18 pin
- Mocked @hamama/ui and @hamama/shared-types in test to avoid native Expo dependency chain
