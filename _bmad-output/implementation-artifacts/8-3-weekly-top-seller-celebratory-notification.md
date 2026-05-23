# Story 8.3: Weekly Top-Seller Celebratory Notification

Status: done

## Story

As a merchant,
I want to receive a weekly push notification celebrating my top-selling product,
So that I feel recognized and motivated to keep my catalog updated.

## Acceptance Criteria

1. **[Weekly job schedule]** Given a merchant completed at least one order in the past 7 days, when the weekly BullMQ job runs every Sunday at 10:00 AM Cairo time, then a push notification is sent with their top-selling product and order count.

2. **[Zero sales suppression]** Given a merchant completed zero orders in the past 7 days, when the weekly job runs, then no notification is sent.

3. **[Notification copy]** Given a top seller exists, when notification is sent, then Arabic copy follows `أكتر منتج اتباع الأسبوع ده: [اسم المنتج] - [عدد] أوردر` or the approved product copy.

4. **[Deep link]** Given the merchant taps the notification, when app opens, then it navigates to the weekly tab of the merchant earnings dashboard.

5. **[Operational safety]** Given the job fails for one merchant, when processing continues, then other merchants are not blocked and the failure is logged.

## Tasks / Subtasks

- [x] Task 1 - Shared notification payload types (AC: 3, 4)
  - [x] Add `MerchantWeeklyTopSellerNotificationPayload` type.
  - [x] Include route/deep-link target for Story 8.1 weekly earnings tab.

- [x] Task 2 - Backend weekly aggregation job (AC: 1, 2, 5)
  - [x] Add BullMQ repeatable job scheduled for Sunday 10:00 Africa/Cairo.
  - [x] Query each merchant's completed orders from the previous 7 days.
  - [x] Determine top-selling product by quantity/order count using deterministic tie-breaker.
  - [x] Skip merchants with zero completed orders.

- [x] Task 3 - Push notification sending (AC: 1, 3, 5)
  - [x] Reuse existing FCM/Expo push notification module.
  - [x] Send Arabic celebratory copy and deep-link payload.
  - [x] Log per-merchant failures without stopping the full job.

- [x] Task 4 - Merchant app deep link handling (AC: 4)
  - [x] Update merchant notification payload handler to route to `earnings` weekly tab.
  - [x] Coordinate route params with Story 8.1.

- [x] Task 5 - Tests (AC: 1-5)
  - [x] Add job tests for top seller selection, zero-sales skip, timezone scheduling, and failure isolation.
  - [x] Add notification payload/deep-link tests in merchant app.

## Dev Notes

### Architecture Guardrails

- Use BullMQ on existing Redis; do not add a new scheduler service.
- Timezone must be Cairo time, not server local timezone.
- Notification tone should be celebratory only when there is actual success; never send a negative zero-sales message.

### Existing Codebase Context

- Story 8.1 owns the earnings weekly tab target.
- Existing monitoring/Sentry setup should capture job failures.
- Push notification infrastructure may be in `backend/api/src/modules/fcm` in this repo.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 8.3]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#NFR-05.7]
- [Source: _bmad-output/planning-artifacts/architecture.md#BullMQ on Redis]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

N/A

### Completion Notes List

- Added `MerchantWeeklyTopSellerNotificationPayload` type in `packages/shared-types/src/merchant-weekly-top-seller.types.ts` and exported from `index.ts`.
- Created `backend/api/src/modules/merchant-weekly-top-seller/` module with:
  - `merchant-weekly-top-seller.processor.ts` — `@Processor` class that aggregates top-selling products per merchant and sends FCM notifications with Arabic copy and deep-link payload.
  - `merchant-weekly-top-seller.scheduler.ts` — `OnModuleInit` service that registers the repeatable BullMQ job with cron `0 10 * * 0` and `tz: 'Africa/Cairo'`. Removes stale schedules on each deploy.
  - `merchant-weekly-top-seller.module.ts` — registers the queue, processor, and scheduler.
- Registered `MerchantWeeklyTopSellerModule` in `app.module.ts`.
- Updated `apps/merchant/lib/notification-payload-handler.ts`:
  - Added import for `MerchantWeeklyTopSellerNotificationPayload`.
  - Exported `MERCHANT_WEEKLY_TOP_SELLER_TYPE` constant.
  - Added `parseWeeklyTopSellerDeepLink()` function.
- Updated `apps/merchant/app/_layout.tsx` `handleNotificationResponse` callback to route weekly top-seller taps to `/(home)/earnings?tab=week` (AC4). Added `router` dependency.
- Added unit tests in `backend/api/src/modules/merchant-weekly-top-seller/__tests__/merchant-weekly-top-seller.processor.spec.ts` covering all 5 ACs.
- Extended `apps/merchant/__tests__/notification-payload-handler.spec.ts` with `parseWeeklyTopSellerDeepLink` test suite (AC4).

### File List

- `packages/shared-types/src/merchant-weekly-top-seller.types.ts` (new)
- `packages/shared-types/src/index.ts` (modified)
- `backend/api/src/modules/merchant-weekly-top-seller/merchant-weekly-top-seller.processor.ts` (new)
- `backend/api/src/modules/merchant-weekly-top-seller/merchant-weekly-top-seller.scheduler.ts` (new)
- `backend/api/src/modules/merchant-weekly-top-seller/merchant-weekly-top-seller.module.ts` (new)
- `backend/api/src/modules/merchant-weekly-top-seller/__tests__/merchant-weekly-top-seller.processor.spec.ts` (new)
- `backend/api/src/app.module.ts` (modified)
- `apps/merchant/lib/notification-payload-handler.ts` (modified)
- `apps/merchant/app/_layout.tsx` (modified)
- `apps/merchant/__tests__/notification-payload-handler.spec.ts` (modified)
