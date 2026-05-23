# Story 15-1: Payment Retry — Automatic 3-Attempt Recovery

Status: ready-for-dev

## Story

As a customer,
I want failed payment transactions to be automatically retried up to 3 times before the order is failed,
So that transient network errors or gateway timeouts don't silently fail my order.

## Acceptance Criteria

1. **[Vodafone Cash / InstaPay retry]** Given a Vodafone Cash or InstaPay payment webhook is not received within 20 seconds of order placement, then the system enqueues a retry check; if payment is still not confirmed after 3 retry checks (each 20 seconds apart, total ≤ 60 seconds), then the order is automatically cancelled with status `payment_failed` and the customer receives a push notification: "لم يتم تأكيد الدفع — يرجى المحاولة مرة أخرى".

2. **[Hamama Pay retry]** Given a Hamama Pay wallet reservation fails due to a transient DB error (not insufficient balance), then the service retries the reservation up to 3 times with exponential back-off (1s, 2s, 4s); if all retries fail, the order is failed with a clear error; if the failure is due to insufficient balance, no retry is performed.

3. **[Paymob card / intl-card retry]** Given a Paymob payment initiation call returns a 5xx error or times out (>10s), then the service retries the API call up to 3 times with 5-second intervals; if all 3 calls fail, the checkout returns a structured error `{ code: "PAYMENT_GATEWAY_UNAVAILABLE" }` to the customer app and no order is created.

4. **[Order cleanup on final failure]** Given all retry attempts are exhausted for any payment method, then: the order is moved to `payment_failed` status (not `cancelled`), a `payment_failed` event is emitted via Socket.IO to the customer, and a Sentry alert is fired with the payment method and order ID.

5. **[No duplicate charges]** Given a retry is triggered after a possible partial success, then the service checks for an existing confirmed transaction before initiating a new attempt — idempotency keys are used on all Paymob API calls.

6. **[Admin visibility]** Given an order reaches `payment_failed` status, then it appears in the admin order monitoring dashboard with a distinct "فشل الدفع" status badge and is excluded from merchant order queues.

## Tasks / Subtasks

- [ ] Task 1 — Shared types
  - [ ] Add `'payment_failed'` to `OrderStatus` union in `packages/shared-types/src/order.types.ts`
  - [ ] Add `PaymentRetryEvent: { orderId, attempt, paymentMethod, reason }` to shared types
  - [ ] Run `pnpm build` in `packages/shared-types`

- [ ] Task 2 — Prisma migration
  - [ ] Add `payment_failed` to `order_status` enum in Prisma schema
  - [ ] Run `pnpm prisma migrate dev --name add-payment-failed-status`
  - [ ] Add index on `orders(status)` if not already present

- [ ] Task 3 — BullMQ payment retry queue
  - [ ] Create `backend/api/src/modules/payments/payment-retry.processor.ts`
  - [ ] Queue name: `payment-retry`; job data: `{ orderId, paymentMethod, attempt: number, maxAttempts: 3 }`
  - [ ] Processor logic: check current payment status → if still pending and attempt < 3, re-check webhook receipt → if still not confirmed, re-enqueue with `delay: 20000` and `attempt + 1`
  - [ ] On final failure (attempt === 3): call `OrdersService.failPayment(orderId)` → sets status to `payment_failed`, emits Socket.IO `order:payment_failed` event to customer room, fires Sentry alert
  - [ ] Register queue in `PaymentsModule`

- [ ] Task 4 — PaymentsService: Paymob idempotency
  - [ ] Add `idempotencyKey` (UUID per order + attempt) to all Paymob API requests via `X-Idempotency-Key` header
  - [ ] Wrap `requestPaymentKey` call in retry wrapper: `retryWithBackoff(fn, { attempts: 3, delayMs: 5000 })`
  - [ ] Create `backend/api/src/common/utils/retry.ts` — `retryWithBackoff<T>(fn, opts)` utility using `setTimeout` promises

- [ ] Task 5 — WalletService Hamama Pay retry
  - [ ] Wrap `reserveInTx` in `retryWithBackoff` for non-balance errors only
  - [ ] Distinguish `WalletInsufficientFundsError` (no retry) from transient DB errors (retry)

- [ ] Task 6 — OrdersService `failPayment`
  - [ ] Add `failPayment(orderId: string)` method: sets `status = 'payment_failed'`, records in `order_status_history`, emits Socket.IO event, sends push notification via `NotificationsService`
  - [ ] Update admin order monitoring: `payment_failed` filter in `GET /admin/orders?status=payment_failed`

- [ ] Task 7 — Customer app UI
  - [ ] Handle `order:payment_failed` Socket.IO event in `useOrderTracking` hook
  - [ ] Show inline error banner on order status screen: "فشل تأكيد الدفع — حاول مرة أخرى أو اختر طريقة دفع مختلفة" with CTA button to retry checkout
  - [ ] Update order history list: `payment_failed` orders show red "فشل الدفع" badge

- [ ] Task 8 — Tests
  - [ ] `payment-retry.processor.spec.ts` — enqueues on pending; retries up to 3; calls `failPayment` on final failure; does NOT retry on balance error
  - [ ] `retry.util.spec.ts` — retries on error; stops at max attempts; resolves on success before max
  - [ ] `orders.service.spec.ts` — `failPayment` sets correct status + emits event + sends notification
  - [ ] Customer: `order-status.test.tsx` — displays payment_failed banner when Socket.IO event received

## Dev Notes

### Architecture Guardrails
- BullMQ is already installed for driver cashout (Epic 6). Reuse the same Redis connection.
- The `payment-retry` queue is separate from the cashout queue to avoid priority conflicts.
- **Idempotency**: Paymob does not natively support `X-Idempotency-Key` — use the order ID + attempt number as the Paymob `merchant_order_id` suffix (e.g., `ORDER_UUID_attempt2`) to prevent duplicate charges. Check Paymob docs for deduplication window.
- **Hamama Pay**: The existing `optimistic concurrency on Wallet.version (5 retries)` in `WalletService` is for concurrency, not for payment flow retries. The new `retryWithBackoff` wraps the outer `$transaction` call for DB connection errors only.
- Socket.IO room naming: customer order room is `order:{orderId}` — check existing gateway for exact room naming convention.
- `payment_failed` is distinct from `cancelled`: cancelled = customer action; payment_failed = gateway failure. Merchants never see payment_failed orders.

### NFR Reference
- NFR-03.4: "The system must implement automatic retry for failed payment transactions — maximum 3 retries within 60 seconds before failing the order."

### Existing Codebase Context
- BullMQ cashout processor: `backend/api/src/modules/payouts/` (Epic 6)
- WalletService: `backend/api/src/modules/wallet/wallet.service.ts` (Epic 12-5/12-6)
- PaymentsService: `backend/api/src/modules/payments/payments.service.ts`
- Socket.IO gateway: `backend/api/src/modules/gateway/`
- OrdersService: `backend/api/src/modules/orders/orders.service.ts`

## Dev Agent Record

### Agent Model Used
_to be filled_

### Debug Log References
_to be filled_
