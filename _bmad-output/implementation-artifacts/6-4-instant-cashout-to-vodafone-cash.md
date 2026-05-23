# Story 6.4: Instant Cashout to Vodafone Cash

Status: done

## Story

As a driver,
I want to cash out my earnings instantly to my Vodafone Cash wallet,
So that I have immediate access to my income without waiting for a weekly settlement.

## Acceptance Criteria

1. **[Cashout confirmation]** Given a driver has a positive confirmed earnings balance, when they tap `اسحب أرباحي دلوقتي`, then a confirmation sheet shows amount, Vodafone Cash number on file, fees if any, and `تأكيد السحب`.

2. **[Cashout endpoint]** Given the driver confirms, when `POST /api/v1/drivers/cashout` is called, then the backend validates driver identity, balance, and cashout eligibility.

3. **[Paymob disbursement]** Given validation succeeds, when the cashout job runs, then Paymob instant disbursement is called, the driver wallet balance is debited, and a `driver_cashout` transaction record is created with Paymob reference ID.

4. **[Success UX]** Given Paymob confirms the transfer, when the app receives success, then the driver sees `تم التحويل - هيوصلك رسالة SMS من Vodafone` and the balance refreshes.

5. **[Failure safety]** Given Paymob fails or times out, when cashout cannot be processed, then the driver sees a retry option, the balance remains unchanged, and a Sentry alert/log captures the error.

6. **[No double spend]** Given a driver taps confirm more than once or retries, when requests overlap, then idempotency prevents duplicate payouts.

## Tasks / Subtasks

- [x] Task 1 - Shared cashout types (AC: 1-6)
  - [x] Add `DriverCashoutRequest`, `DriverCashoutResponse`, `DriverWalletBalance`, and cashout status types to `packages/shared-types/src/driver.types.ts` or `payment.types.ts`.
  - [x] Include Paymob reference fields and idempotency key field.

- [x] Task 2 - Backend cashout endpoint (AC: 2, 5, 6)
  - [x] Add `POST /api/v1/drivers/cashout` protected by `DriverGuard`.
  - [x] Validate positive confirmed balance, Vodafone Cash phone, no pending duplicate cashout, and driver active/verified state.
  - [x] Create pending cashout transaction with idempotency key before dispatching the job.

- [x] Task 3 - BullMQ Paymob job (AC: 3, 5, 6)
  - [x] Reuse existing Redis/BullMQ infrastructure.
  - [x] Call Paymob through existing `backend/api/src/modules/payments/paymob.service.ts` patterns.
  - [x] Mark transaction success/failure atomically and keep balance unchanged on failure.
  - [x] Add Sentry logging for Paymob errors and unexpected failures.

- [x] Task 4 - Driver earnings/cashout UI (AC: 1, 4, 5)
  - [x] Add cashout CTA and confirmation sheet in driver earnings screen.
  - [x] Display Vodafone Cash number on file without exposing unnecessary PII.
  - [x] Handle pending, success, failed, and retry states.

- [x] Task 5 - Tests (AC: 1-6)
  - [x] Add backend tests for balance validation, unverified driver rejection, idempotency, Paymob success, Paymob failure, and no double debit.
  - [x] Add job processor tests for retry and final failure behavior.
  - [x] Add driver UI tests for confirmation sheet and retry copy.

## Dev Notes

### Architecture Guardrails

- Cashout should run asynchronously through BullMQ on Redis; do not block the HTTP request on slow Paymob calls unless the existing payment module already standardizes that behavior.
- Paymob integration should live in or delegate to `backend/api/src/modules/payments/`.
- Use database transaction/idempotency controls to prevent duplicate payouts.

### Existing Codebase Context

- Existing payment stories created Paymob service/tests for Vodafone Cash and InstaPay customer payments.
- Driver module is singular `backend/api/src/modules/driver/`.
- Driver app currently has `apps/driver/app/(home)/profile.tsx` and `index.tsx`; earnings screen may need to be created.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 6.4]
- [Source: _bmad-output/planning-artifacts/architecture.md#Addition 2: BullMQ on Redis]
- [Source: _bmad-output/planning-artifacts/architecture.md#Payments]

## Dev Agent Record

### Agent Model Used

GitHub Copilot

### Debug Log References

### Completion Notes List

- Cashout runs async via BullMQ `driver-cashout` queue; HTTP returns immediately with `pending` status.
- Balance is debited atomically with cashout record creation (Prisma transaction) to prevent double-spend.
- Final BullMQ attempt restores balance via `walletBalanceEGP: { increment: amountEGP }` if Paymob permanently fails.
- `vodafoneCashPhone` is masked (`010****5678`) in all API responses; raw phone only sent to Paymob inside the processor.
- New Prisma models: `DriverCashoutStatus` enum + `DriverCashout` table — migration `20260425200000_add_driver_cashout`.

### File List

- `packages/shared-types/src/driver.types.ts` — added `DriverCashoutStatus`, `DriverWalletBalance`, `DriverCashoutRequest`, `DriverCashoutResponse`
- `packages/shared-types/src/index.ts` — exported new cashout types
- `backend/api/prisma/schema.prisma` — added `DriverCashoutStatus` enum, wallet fields on `Driver`, `DriverCashout` model
- `backend/api/prisma/migrations/20260425200000_add_driver_cashout/migration.sql` — DB migration
- `backend/api/src/modules/driver/driver.service.ts` — added `getWalletBalance`, `requestCashout`
- `backend/api/src/modules/driver/driver.controller.ts` — added `GET /driver/me/wallet`, `POST /driver/me/cashout`
- `backend/api/src/modules/driver/cashout.processor.ts` — BullMQ processor with Paymob disbursement + Sentry
- `backend/api/src/modules/driver/driver.module.ts` — registered BullMQ queue, CashoutProcessor, PaymobService
- `backend/api/src/modules/driver/__tests__/driver-cashout.service.spec.ts` — service unit tests
- `backend/api/src/modules/driver/__tests__/cashout.processor.spec.ts` — processor unit tests
- `packages/api-client/src/index.ts` — added `getDriverWallet`, `requestDriverCashout`
- `apps/driver/app/(home)/earnings.tsx` — driver earnings screen with cashout CTA + confirmation sheet
- `apps/driver/__tests__/earnings.spec.tsx` — driver UI tests
