# Story 12.6: Hamama Pay Checkout, Refunds & Controls

Status: done

<!-- Note: Created by bmad-create-story (Bob, SM) on 2026-05-07. Validation is optional before dev-story. -->

## Story

As a customer,
I want to pay orders from my Hamama Pay balance and receive refunds back to the wallet when eligible,
so that order payment and recovery feel instant and transparent.

## Acceptance Criteria

1. **[Reserve then capture]** Given a customer has enough Hamama Pay balance, when they select Hamama Pay at checkout, then the order total is reserved from wallet balance before order creation and captured only when the order transitions to a confirmed state (merchant accepted).

2. **[Cancellation refund]** Given an order paid with Hamama Pay is cancelled before merchant acceptance, when cancellation succeeds, then the reserved amount is released immediately and a wallet ledger entry explains the refund in Arabic.

3. **[Insufficient balance handling]** Given a wallet payment fails validation or has insufficient balance, when checkout is submitted, then the order is not created and the customer can choose another payment method without losing the cart.

## Tasks / Subtasks

- [ ] Task 1 — Shared types extension (AC: 1, 2, 3)
  - [ ] Extend `packages/shared-types/src/order.types.ts` `PaymentMethod` enum with `'hamama_pay'`. Update any switch/exhaustive checks in payments and checkout flows.
  - [ ] Add `WalletReservationResult` (ok, reservationRef, balanceAfterEgp) and `WalletReleaseResult` types to `packages/shared-types/src/wallet.types.ts`.

- [ ] Task 2 — Backend reserve / capture / release (AC: 1, 2, 3)
  - [ ] Extend `WalletService` (Story 12.5) with `reserve(customerId, amountEgp, orderInternalRef)`, `capture(reservationRef)`, `release(reservationRef, reasonAr)`.
  - [ ] `reserve()`: in a `$transaction`, ensure `availableEgp >= amountEgp`, decrement `availableEgp`, increment `pendingEgp`, create `WalletTransaction` `{ type: 'reservation', status: 'pending', amountEgp, internalRef: reservationRef }`. If insufficient, throw `WALLET_INSUFFICIENT_BALANCE` (mapped to 400 with `code: 'WALLET_INSUFFICIENT_BALANCE'`).
  - [ ] `capture()`: in `$transaction`, mark reservation `status='completed'` (type stays `reservation`), insert `{ type: 'order_charge', status: 'completed', amountEgp, balanceAfterEgp, orderId }`, decrement `pendingEgp`. Idempotent on `reservationRef`.
  - [ ] `release()`: in `$transaction`, mark reservation `status='failed'` with reason, insert `{ type: 'reservation_release', status: 'completed', amountEgp, descriptionAr: reasonAr, orderId }`, increment `availableEgp`, decrement `pendingEgp`. Idempotent.

- [ ] Task 3 — Checkout integration (AC: 1, 3)
  - [ ] Extend `OrdersService.create()` (existing in `backend/api/src/modules/orders/`): when `paymentMethod === 'hamama_pay'`, call `WalletService.reserve()` BEFORE creating the order row. If reservation fails, do not create the order; return structured error `{ statusCode: 400, code: 'WALLET_INSUFFICIENT_BALANCE' }`.
  - [ ] Persist `walletReservationRef` on the new `Order` row (add nullable column via migration `add_order_wallet_reservation_ref`).
  - [ ] Run reservation + order creation inside one Prisma `$transaction` so a partial failure cannot leave a reserved-without-order state.

- [ ] Task 4 — Status-driven capture (AC: 1)
  - [ ] When an order transitions to `merchant_accepted` (existing `OrderStatusService`), call `WalletService.capture(order.walletReservationRef)`.
  - [ ] On any failure mode that voids the reservation before acceptance (e.g., merchant rejection, customer cancellation per Story 4.4), call `WalletService.release()`.
  - [ ] All transitions write to `order_status_history` (existing audit table).

- [ ] Task 5 — Cancellation refund (AC: 2)
  - [ ] In the existing customer cancellation endpoint (Story 4.4 `OrdersController.cancel()`), when `paymentMethod === 'hamama_pay'`, call `WalletService.release(reservationRef, 'استرداد الطلب الملغي')` after cancellation succeeds.
  - [ ] Ensure release happens once even if the cancellation endpoint is retried (idempotency on `reservationRef`).

- [ ] Task 6 — Refund-after-capture path (AC: 2)
  - [ ] Add `WalletService.refund(orderId, amountEgp, reasonAr)` for admin-initiated refunds after merchant acceptance. Inserts `{ type: 'order_refund', status: 'completed' }` and increments `availableEgp`. Idempotent on `(orderId, type='order_refund')`.
  - [ ] Expose under `POST /api/v1/admin/orders/:id/refund-to-wallet` (AdminGuard) — Story 9.x audit log entry required (NFR-02.6).
  - [ ] No automatic refund logic for unrelated failure modes — refund is explicit and admin-triggered.

- [ ] Task 7 — Customer checkout UI (AC: 1, 3)
  - [ ] In `apps/customer/app/(checkout)/payment.tsx`, add Hamama Pay as a selectable method when `useWallet().availableEgp >= cartTotalEgp`. Show inline balance preview.
  - [ ] If balance insufficient, the option is disabled with Arabic helper `رصيدك مش كافي — اشحن المحفظة الأول` and a deep link to the wallet top-up screen (Story 12.5).
  - [ ] On submit failure with `WALLET_INSUFFICIENT_BALANCE` (race), show toast `الرصيد اتغير — اختر طريقة دفع تانية` and keep cart intact (do not clear).
  - [ ] On success, route to existing order confirmation screen.

- [ ] Task 8 — API client + hooks (AC: 1, 2, 3)
  - [ ] No new client functions are strictly required — order creation and cancellation already exist. Confirm `paymentMethod: 'hamama_pay'` is accepted by `createOrder` in `packages/api-client/src/index.ts`.
  - [ ] After successful order creation or cancellation, invalidate `WALLET_KEYS` so the wallet screen shows the updated balance immediately.

- [ ] Task 9 — Tests and validation (AC: 1, 2, 3)
  - [ ] Backend tests: reserve fails on insufficient balance and does not create order; reserve + capture flow produces correct ledger; release on cancellation refunds available balance once; capture is idempotent across retries; admin refund path; concurrent reserve attempts cannot overdraw.
  - [ ] Customer tests: option disabled with helper when balance insufficient; race-condition error keeps cart intact; success path invalidates wallet query key.
  - [ ] Run `pnpm --filter @hamama/backend-api test -- wallet` (covers reserve/capture/release added in Story 12.5 wallet tests + this story's checkout integration) and `pnpm --filter @hamama/app-customer test -- checkout`.

## Dev Notes

### BMAD Discovery Summary

- Selected from sprint-status backlog after 12-5.
- Phase-3 — depends on Story 12.5 wallet ledger primitives. Money correctness is non-negotiable.

### Architecture Guardrails

- All routes `/api/v1/`. Customer routes `CustomerGuard`. Admin refund route `AdminGuard`. `{ data: T }` envelope, structured error envelope.
- Multi-tenancy: orders already scoped by `neighborhoodId`. Wallet is per-customer (cross-neighborhood).
- Money: `Decimal(12,2)` only. Arithmetic via `Decimal.js`. Never JS float.
- Idempotency:
  - `reservationRef` (UUID generated at order creation) is the idempotency key for reserve/capture/release.
  - Capture and release MUST be safe to retry — same input → same final state.
- All multi-row writes wrapped in Prisma `$transaction`. Order create + reservation are atomic.
- Optimistic concurrency on `Wallet.version` (added in Story 12.5).
- Audit: every wallet ledger row is immutable (NFR-02.6). Admin refund writes an additional audit log entry.
- PCI-DSS scope minimization preserved (NFR-02.4) — wallet flow is internal; no card data is touched here.
- Cart preservation on payment failure: never clear `cart-store.ts` on a payment error; only on confirmed order creation (existing behavior).

### Existing Codebase Context

- `backend/api/src/modules/orders/orders.service.ts` — existing `create()`, `cancel()`. Extend, do not fork.
- `backend/api/src/modules/orders/order-status.service.ts` (or equivalent) — status transitions to `merchant_accepted`. Hook capture here.
- `apps/customer/app/(checkout)/payment.tsx` — payment selection UI (Story 4.x).
- Wallet primitives from Story 12.5 (`WalletService`, `Wallet`, `WalletTransaction`).

### Prior Story Intelligence

- Story 4.3 — Paymob webhook idempotency, HMAC, IP whitelist.
- Story 4.4 — customer cancellation pre-merchant-acceptance.
- Story 6.4 — Paymob driver cashout idempotency.
- Story 9.5 — admin override audit log pattern.
- Story 12.5 — wallet ledger primitives, optimistic concurrency, transaction shape.

### UX and Copy Notes

- Arabic copy:
  - Method label: `حمامة Pay`
  - Balance preview: `رصيدك: {balance} ج.م`
  - Insufficient: `رصيدك مش كافي — اشحن المحفظة الأول`
  - Race error: `الرصيد اتغير — اختر طريقة دفع تانية`
  - Refund description: `استرداد الطلب الملغي`
- RTL preserved (NFR-05.4). Tap targets ≥48dp (NFR-05.3).

### Deferred Work Check

- Partial refunds, multi-tender (split between Hamama Pay + cash), promotional credits, expiry on wallet balance — out of scope.
- Hamama Pay for corporate accounts (Story 12.4) — not bundled here. Corporate orders continue using cash/card invoice handoff for this story.

### Testing Guidance

- Backend: `pnpm --filter @hamama/backend-api test -- wallet`, `pnpm --filter @hamama/backend-api test -- orders`.
- Customer: `pnpm --filter @hamama/app-customer test -- checkout`.
- Manual smoke: end-to-end Hamama Pay order → cancel → verify balance returns; Hamama Pay order → merchant accept → verify capture; admin refund.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 12.6: Hamama Pay Checkout, Refunds & Controls]
- [Source: _bmad-output/planning-artifacts/prd.md#Phase 3 Hamama Pay]
- [Source: _bmad-output/planning-artifacts/architecture.md#Paymob webhook]
- [Source: _bmad-output/implementation-artifacts/4-3-vodafone-cash-and-instapay-payment.md]
- [Source: _bmad-output/implementation-artifacts/4-4-order-cancellation-before-merchant-acceptance.md]
- [Source: _bmad-output/implementation-artifacts/9-5-manual-payout-override-with-audit-log.md]
- [Source: _bmad-output/implementation-artifacts/12-5-hamama-pay-wallet-ledger-and-top-up.md]

## Dev Agent Record

### Agent Model Used

GitHub Copilot

### Debug Log References

### Completion Notes List

### File List
