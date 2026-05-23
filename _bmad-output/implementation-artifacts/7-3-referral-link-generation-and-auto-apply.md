# Story 7.3: Referral Link Generation & Auto-Apply

Status: done

## Story

As a customer,
I want to share a referral link that automatically applies a discount for my friend's first order,
So that I earn a reward and my friend gets a benefit without any manual code entry.

## Acceptance Criteria

1. **[Referral link creation]** Given a customer opens the referral screen, when they tap `شارك رابط الدعوة`, then a unique deep link `hamama.app/ref/:code` is generated and the native share sheet opens with Arabic copy.

2. **[Deep link attribution]** Given a new user opens or installs the app via a referral deep link, when they complete OTP registration, then the referral code is associated with their account without manual entry.

3. **[Checkout discount]** Given a referred user places their first order, when checkout loads, then `خصم الدعوة 15 ج.م مطبق` appears and the discount is included in totals.

4. **[Reward credit]** Given the referred user's first order reaches `delivered`, when settlement runs, then the referrer receives the referral reward and a push notification.

5. **[Abuse prevention]** Given referral attribution is attempted, when the user is existing, self-referring, or the code is invalid/expired, then no discount/reward is applied and the app fails gracefully.

## Tasks / Subtasks

- [x] Task 1 - Shared referral types (AC: 1-5)
  - [x] Add `ReferralCode`, `ReferralAttribution`, `ReferralReward`, and checkout discount types.
  - [x] Export from shared types for customer app and backend.

- [x] Task 2 - Backend referral service (AC: 1, 2, 4, 5)
  - [x] Add endpoint to create/get current customer's referral code.
  - [x] Add attribution endpoint or auth registration integration to attach referral code after OTP registration.
  - [x] Validate no self-referral, no existing-user attribution, and one referral per new customer.
  - [x] Credit referrer only after first referred order is delivered.

- [x] Task 3 - Checkout discount integration (AC: 3)
  - [x] Extend checkout calculation to include referral first-order discount.
  - [x] Show discount in customer checkout totals without hiding delivery fee or merchant subtotals.
  - [x] Ensure discount cannot stack in unsupported ways with first-order coupon unless product rules allow it.

- [x] Task 4 - Customer deep link and share UI (AC: 1, 2)
  - [x] Add referral screen under customer profile/home.
  - [x] Configure Expo Linking for `hamama.app/ref/:code`.
  - [x] Store pending referral code through install/open and apply after OTP registration.
  - [x] Open native share sheet with Arabic message.

- [x] Task 5 - Notifications and reward UX (AC: 4)
  - [x] Send push notification to referrer after reward credit (via FcmService in maybeCrediteReferralReward).
  - [x] Show reward status/history in referral screen.

- [x] Task 6 - Tests (AC: 1-5)
  - [x] Add backend tests for code creation, attribution, first-order discount, reward credit, and abuse cases.
  - [x] Add customer tests for deep link capture, share sheet invocation, and checkout discount display.

## Dev Notes

### Architecture Guardrails

- Referral attribution must be server-authoritative; do not trust only locally stored referral codes.
- Checkout totals must continue using existing cart/checkout calculation services.
- Keep all discount math auditable for future exports/admin reporting.

### Existing Codebase Context

- Customer OTP registration and checkout flows already exist from Epics 2 and 4.
- Shared checkout/payment types exist in `packages/shared-types/src/checkout.types.ts` and payment files.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 7.3]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#First order delight]
- [Source: _bmad-output/planning-artifacts/architecture.md#API response conventions]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.6 (GitHub Copilot)

### Debug Log References

None

### Completion Notes List

- Prisma schema: added `ReferralCode`, `ReferralAttribution`, `ReferralReward` models with correct relations and unique constraints
- Abuse prevention: self-referral, existing-user, and duplicate attribution checks in `ReferralService.applyReferral()`
- DB-level race condition guard: `@unique` on `referredUserId` + Prisma P2002 error catch
- Discount is server-authoritative; client only shows preview row from pending store code
- Reward credited fire-and-forget after order delivered via `maybeCrediteReferralReward(orderId)`
- FCM push notification sent to referrer on reward credit via existing `FcmService`
- Deep link handled via Expo Router `app/ref/[code].tsx` + Zustand+AsyncStorage pending store
- Referral code cleared from store after OTP registration confirms `isNewUser`

### File List

- `packages/shared-types/src/referral.types.ts` (new)
- `packages/shared-types/src/checkout.types.ts` (modified)
- `packages/shared-types/src/index.ts` (modified)
- `backend/api/prisma/schema.prisma` (modified)
- `backend/api/src/modules/referral/referral.service.ts` (new)
- `backend/api/src/modules/referral/referral.controller.ts` (new)
- `backend/api/src/modules/referral/referral.module.ts` (new)
- `backend/api/src/modules/referral/dto/apply-referral.dto.ts` (new)
- `backend/api/src/modules/referral/__tests__/referral.service.spec.ts` (new)
- `backend/api/src/app.module.ts` (modified)
- `backend/api/src/modules/auth/dto/verify-otp.dto.ts` (modified)
- `backend/api/src/modules/auth/auth.service.ts` (modified)
- `backend/api/src/modules/auth/auth.module.ts` (modified)
- `backend/api/src/modules/orders/orders.service.ts` (modified)
- `backend/api/src/modules/orders/orders.module.ts` (modified)
- `packages/api-client/src/index.ts` (modified)
- `apps/customer/stores/referral.store.ts` (new)
- `apps/customer/hooks/useReferralCode.ts` (new)
- `apps/customer/hooks/useReferralRewards.ts` (new)
- `apps/customer/app/ref/[code].tsx` (new)
- `apps/customer/__tests__/referral.test.tsx` (new)
- `apps/customer/app/_layout.tsx` (modified)
- `apps/customer/app/(auth)/otp.tsx` (modified)
- `apps/customer/app/(profile)/referral.tsx` (new)
- `apps/customer/app/(profile)/_layout.tsx` (modified)
- `apps/customer/app/(home)/profile.tsx` (modified)
- `apps/customer/app/(home)/checkout.tsx` (modified)
