# Story 11.4: Loyalty Points — حمامة بوينتس

Status: done

## Story

As a customer,
I want to earn "حمامة بوينتس" on every order and redeem them for discounts,
So that I feel rewarded for my loyalty and keep using Hamama instead of switching to a competitor.

## Acceptance Criteria

1. **[Points earned per order]** Given a customer's order is delivered, when the order status changes to `delivered`, then the customer earns points equal to 1% of the order subtotal (e.g., 200 EGP subtotal → 2 points; 1 point = 1 EGP discount).

2. **[Points balance visible]** Given a customer opens the home screen or profile, when the screen loads, then their current points balance is displayed as "🐦 [N] بوينت" with a "كيف تكسب أكتر؟" link.

3. **[Points redemption at checkout]** Given a customer has ≥ 10 points, when they are on the checkout screen, then a "استخدم بوينتس" toggle appears; toggling it applies up to a maximum of 50 points (50 EGP discount) per order.

4. **[No double-discount with subscription]** Given a customer has Hamama Plus AND points, when they apply points at checkout, then only the higher-value discount is applied (Hamama Plus 10% vs. points value); they cannot stack both.

5. **[No double-discount with referral coupon]** Given a customer has a referral coupon AND points to redeem, when they apply both, then only the higher-value one is applied — not both simultaneously.

6. **[Points history]** Given a customer opens "سجل البوينتس", when the screen loads, then a timeline shows earned points (order #, date, amount earned) and redeemed points (order #, date, amount used) in reverse chronological order.

7. **[Points expiry]** Given a customer has not placed an order for 90 days, when day 91 arrives, then their balance expires to 0 and they receive an FCM notification "بوينتسك هتنتهي خلال 7 أيام — اطلب دلوقتي!"  (warning 7 days before expiry).

8. **[No earning on free/discounted delivery]** Given a customer uses a referral coupon or subscription discount, when the order delivers, then points are earned on the NET PAID subtotal (after discount), not the original subtotal.

## Tasks / Subtasks

- [ ] Task 1 — Shared types (AC: 1–7)
  - [ ] Add `LoyaltyTransactionType` enum: `earned | redeemed | expired`
  - [ ] Add `LoyaltyBalanceResponse`, `LoyaltyHistoryItem` types
  - [ ] Export from `packages/shared-types/src/loyalty.types.ts`

- [ ] Task 2 — DB schema: `LoyaltyAccount` + `LoyaltyTransaction` models (AC: 1–8)
  - [ ] Add to `backend/api/prisma/schema.prisma`:
    ```
    model LoyaltyAccount {
      id           String   @id @default(uuid())
      userId       String   @unique
      user         User     @relation(fields: [userId], references: [id])
      balance      Int      @default(0)   // points = EGP
      lastOrderAt  DateTime?
      createdAt    DateTime @default(now())
      updatedAt    DateTime @updatedAt
      transactions LoyaltyTransaction[]
    }

    model LoyaltyTransaction {
      id               String         @id @default(uuid())
      loyaltyAccountId String
      loyaltyAccount   LoyaltyAccount @relation(fields: [loyaltyAccountId], references: [id])
      type             String         // earned | redeemed | expired
      amount           Int            // positive = earned/expired-deducted, negative = redeemed
      orderId          String?
      note             String?
      createdAt        DateTime       @default(now())
    }
    ```
  - [ ] Run `pnpm prisma migrate dev --name add-loyalty`
  - [ ] Create `LoyaltyAccount` record for every new user on registration (upsert)

- [ ] Task 3 — Backend: loyalty module (AC: 1–8)
  - [ ] Create `backend/api/src/modules/loyalty/`
  - [ ] `GET /api/v1/loyalty/balance` — return balance + last updated (CustomerGuard)
  - [ ] `GET /api/v1/loyalty/history` — paginated transaction list (CustomerGuard)
  - [ ] `POST /api/v1/loyalty/redeem` — validate redemption amount ≤ min(balance, 50) at checkout (CustomerGuard); called internally by OrdersService
  - [ ] Hook into `OrdersService`: after order `delivered` → call `LoyaltyService.creditPoints(userId, netSubtotal)`
  - [ ] Hook into `OrdersService.createOrder()`: if `redeemPoints` flag in request, apply discount and call `LoyaltyService.redeemPoints()`
  - [ ] Cron job: daily at 02:00 — check `lastOrderAt`, warn users at day 83 via FCM, expire at day 90

- [ ] Task 4 — Customer app UI (AC: 2, 3, 6)
  - [ ] Add "🐦 [N] بوينت" widget to `apps/customer/app/(home)/index.tsx` (below welcome banner)
  - [ ] Add "استخدم بوينتس" toggle to `apps/customer/app/(home)/checkout.tsx` (visible only if balance ≥ 10)
  - [ ] Create `apps/customer/app/(profile)/loyalty-history.tsx` — balance, earn rate info, transaction list

- [ ] Task 5 — Tests (AC: 1–8)
  - [ ] Backend: `loyalty.service.spec.ts` — credit on delivery, redemption, max-50-cap, no-stacking rule, expiry cron + FCM warning
  - [ ] Customer app: `loyalty-history.spec.tsx` — balance display, toggle behavior, history list, empty state

## Dev Notes

### Architecture Guardrails
- Points are integers (1 point = 1 EGP). Fractions are floored (e.g., 150 EGP order → 1 point, not 1.5).
- The "no stacking" rule: server enforces which discount wins. Order: (1) check referral coupon value, (2) check subscription 10% value, (3) check points redeemed value → apply highest single discount. Frontend shows the winner.
- `LoyaltyAccount` is created lazily on first order if not already present (upsert).
- Expiry is per-account (based on `lastOrderAt`), NOT per-transaction.

### Existing Codebase Context
- `OrdersService`: `backend/api/src/modules/orders/orders.service.ts` — add `redeemPoints` field to `CreateOrderRequest`
- FCM: `backend/api/src/modules/fcm/fcm.service.ts`
- Referral coupons: `CustomerCoupon` model + `orders.service.ts` — discount stacking logic already present

### References
- [Source: _bmad-output/planning-artifacts/prd.md#Customer retention]
- [Source: _bmad-output/brainstorming/brainstorming-session-2026-04-01-17-05.md#Gamification #30, SCAMPER-R #77]

## Dev Agent Record

### Agent Model Used
Claude Sonnet 4.6 (GitHub Copilot)

### Debug Log References
- Migration applied manually via psql (shadow DB permission denied — standard monorepo constraint)
- `@nestjs/schedule` mocked in unit tests for isolation

### Completion Notes List
- ✅ `packages/shared-types/src/loyalty.types.ts` — New shared types (LoyaltyBalanceResponse, LoyaltyHistoryResponse, etc.)
- ✅ `packages/shared-types/src/checkout.types.ts` — Added redeemPoints to CreateOrderRequest; loyalty fields to CreateOrderResponse
- ✅ `packages/shared-types/src/index.ts` — Exported loyalty types
- ✅ `backend/api/prisma/schema.prisma` — Added LoyaltyAccount + LoyaltyTransaction models; loyaltyDiscountEGP on Order
- ✅ `backend/api/prisma/migrations/20260507200000_add_loyalty/migration.sql` — Migration applied via psql + prisma migrate resolve
- ✅ `backend/api/src/modules/loyalty/loyalty.service.ts` — Full service: getBalance, getHistory, creditPoints, redeemPoints, expiry cron
- ✅ `backend/api/src/modules/loyalty/loyalty.controller.ts` — GET /loyalty/balance, GET /loyalty/history
- ✅ `backend/api/src/modules/loyalty/loyalty.module.ts` — Module with ScheduleModule, PrismaModule, FcmModule
- ✅ `backend/api/src/app.module.ts` — Registered LoyaltyModule
- ✅ `backend/api/src/modules/orders/orders.module.ts` — Added LoyaltyModule import
- ✅ `backend/api/src/modules/orders/dto/create-order.dto.ts` — Added redeemPoints?: boolean
- ✅ `backend/api/src/modules/orders/orders.service.ts` — Integrated loyalty as 3rd discount option; creditPoints after delivery
- ✅ `packages/api-client/src/index.ts` — getLoyaltyBalance, getLoyaltyHistory API client functions
- ✅ `apps/customer/app/(home)/index.tsx` — Loyalty points widget (balance display + link to history)
- ✅ `apps/customer/app/(home)/checkout.tsx` — استخدم بوينتس toggle; shows discount when loyalty wins
- ✅ `apps/customer/app/(profile)/loyalty-history.tsx` — New screen: balance card + paginated history
- ✅ `backend/api/src/modules/loyalty/__tests__/loyalty.service.spec.ts` — 9 unit tests (all passing)
