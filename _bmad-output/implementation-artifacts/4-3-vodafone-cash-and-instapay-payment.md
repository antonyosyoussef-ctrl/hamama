# Story 4.3: Vodafone Cash & InstaPay Payment

Status: done

<!-- Story 4.3 — Epic 4: Order Placement, Payment & Real-Time Tracking -->
<!-- Depends on: Story 4.1 (checkout flow, order creation), Story 4.2 (COD payment, paymentStatus field) -->
<!-- FR-04.2: The system shall support Vodafone Cash as a digital payment method -->
<!-- FR-04.3: The system shall support InstaPay as a digital payment method -->
<!-- NFR-06.3: Vodafone Cash API timeout handling — user-friendly error + retry within 3 seconds -->
<!-- NFR-06.4: InstaPay validate transaction reference before confirming — no unverified orders -->

## Story

As a customer,
I want to pay digitally via Vodafone Cash or InstaPay,
so that I don't need cash ready and my payment is processed securely through a CBE-licensed gateway.

## Acceptance Criteria

### AC1 — Paymob Payment Initiation
**Given** a customer selects "فودافون كاش" or "إنستاباي" at checkout
**When** they confirm the order
**Then** the payment is processed through Paymob (CBE-licensed gateway) — no card data stored on Hamama servers
**And** for InstaPay: the transaction reference is validated before the order is confirmed — unverified transactions do not create orders

### AC2 — Vodafone Cash Timeout Handling
**Given** a Vodafone Cash payment request times out
**When** the Paymob API does not respond within 3 seconds
**Then** a user-friendly Arabic error appears: "فيه مشكلة في الدفع — حاول مرة تانية"
**And** payment options are shown again for retry with cart contents preserved

### AC3 — Automatic Retry on Payment Failure
**Given** a failed payment transaction
**When** the first attempt fails
**Then** the system retries automatically up to 3 times within 60 seconds before failing the order
**And** if all retries fail, no order is created and the customer sees: "فشل الدفع — اختار طريقة دفع تانية"

### AC4 — Webhook Confirmation & IP Whitelisting
**Given** a successful digital payment
**When** Paymob confirms the transaction via webhook `POST /api/v1/payments/webhook`
**Then** the order is created and the customer sees the animated confirmation screen
**And** the webhook endpoint enforces IP whitelisting for Paymob's IPs only

## Tasks / Subtasks

### Task 1 — Prisma Schema: Add Digital Payment Fields (AC: 1, 4)
- [ ] 1.1 Add to `Order` model in `schema.prisma`:
  - `paymobTransactionId String? @map("paymob_transaction_id") @db.VarChar(100)` — Paymob's unique transaction ID
  - `paymobOrderId String? @map("paymob_order_id") @db.VarChar(100)` — Paymob's order registration ID
  - `paymentIntentToken String? @map("payment_intent_token") @db.VarChar(255)` — client-side token for Paymob SDK
- [ ] 1.2 Update `paymentStatus` to support digital payment statuses: `'pending_payment'`, `'payment_confirmed'`, `'payment_failed'`
- [ ] 1.3 Generate and apply Prisma migration: `npx prisma migrate dev --name add-digital-payment-fields`

### Task 2 — Shared Types: Add Digital Payment Types (AC: 1, 2, 3, 4)
- [ ] 2.1 Create `packages/shared-types/src/digital-payment.types.ts`:
  ```typescript
  export interface InitiatePaymentRequest {
    orderId: string
    paymentMethod: 'vodafone_cash' | 'instapay'
  }

  export interface InitiatePaymentResponse {
    orderId: string
    paymentMethod: 'vodafone_cash' | 'instapay'
    paymobOrderId: string
    paymentToken: string
    redirectUrl?: string         // For InstaPay bank redirect
    iframeId?: string            // For Paymob iframe (Vodafone Cash)
  }

  export interface PaymentWebhookPayload {
    type: string
    obj: {
      id: number
      order: { id: number }
      success: boolean
      amount_cents: number
      source_data: {
        type: string              // 'wallet' | 'bank_installment'
        sub_type: string          // 'VODAFONE' | 'INSTAPAY'
        pan?: string
      }
      data: {
        txn_response_code?: string
        transaction_no?: string
      }
    }
  }

  export interface PaymentStatusResponse {
    orderId: string
    paymentStatus: 'pending_payment' | 'payment_confirmed' | 'payment_failed'
    paymentMethod: 'vodafone_cash' | 'instapay'
  }
  ```
- [ ] 2.2 Update `PaymentStatus` in `cod.types.ts` to include digital payment statuses
- [ ] 2.3 Update `CreateOrderResponse` in `checkout.types.ts` to include `paymentToken` and `paymobOrderId` for digital payments
- [ ] 2.4 Export new types from `packages/shared-types/src/index.ts`

### Task 3 — Backend: Paymob Service (AC: 1, 2, 3)
- [ ] 3.1 Create `backend/api/src/modules/payments/payments.module.ts`
- [ ] 3.2 Create `backend/api/src/modules/payments/paymob.service.ts`:
  - `authenticate()` — Get Paymob auth token (cached 1hr in Redis)
  - `registerOrder(amount, currency, orderId)` — Register order with Paymob
  - `requestPaymentKey(paymobOrderId, amount, billingData, integrationId)` — Get payment token
  - `initiateWalletPayment(paymentToken, phoneNumber)` — For Vodafone Cash
  - HTTP timeout: 3 seconds (NFR-06.3)
  - Retry logic: up to 3 retries with exponential backoff within 60 seconds
- [ ] 3.3 Create `backend/api/src/modules/payments/paymob.config.ts`:
  - Load from environment: `PAYMOB_API_KEY`, `PAYMOB_HMAC_SECRET`, `PAYMOB_VODAFONE_INTEGRATION_ID`, `PAYMOB_INSTAPAY_INTEGRATION_ID`
  - `PAYMOB_WEBHOOK_IPS` — allowed IP list for webhook whitelisting
- [ ] 3.4 Add Paymob config to `.env.example`

### Task 4 — Backend: Payment Controller & Webhook (AC: 1, 4)
- [ ] 4.1 Create `backend/api/src/modules/payments/payments.controller.ts`:
  - `POST /api/v1/payments/initiate` — Customer initiates digital payment after order creation
  - `POST /api/v1/payments/webhook` — Paymob webhook callback (no auth guard — uses HMAC + IP whitelist)
  - `GET /api/v1/payments/:orderId/status` — Poll payment status (customer)
- [ ] 4.2 Create `backend/api/src/modules/payments/payments.service.ts`:
  - `initiatePayment(orderId, customerId)` — orchestrates Paymob flow
  - `handleWebhook(payload, hmacSignature)` — validates HMAC, updates order status
  - `getPaymentStatus(orderId, customerId)` — returns current payment state
- [ ] 4.3 Create IP whitelisting guard `backend/api/src/modules/payments/guards/paymob-ip.guard.ts`:
  - Reads allowed IPs from config
  - Returns 403 for non-whitelisted IPs
  - Logs blocked attempts with Sentry
- [ ] 4.4 Create HMAC validation utility `backend/api/src/modules/payments/utils/hmac-validator.ts`:
  - Validates Paymob webhook HMAC signature using `PAYMOB_HMAC_SECRET`
  - Constant-time comparison to prevent timing attacks

### Task 5 — Backend: Update Order Flow for Digital Payments (AC: 1, 3, 4)
- [ ] 5.1 Update `orders.service.ts` `createOrder()`:
  - For `vodafone_cash` / `instapay`: set `paymentStatus: 'pending_payment'`
  - Do NOT confirm order until Paymob webhook confirms payment
  - Return `paymentToken` and `paymobOrderId` in response for client-side use
- [ ] 5.2 Add `confirmDigitalPayment(orderId, paymobTransactionId)` to `orders.service.ts`:
  - Called by webhook handler after successful payment verification
  - In single transaction: update `paymentStatus` to `'payment_confirmed'`, store `paymobTransactionId`
  - Send push notification (same as COD success flow)
- [ ] 5.3 Add `failDigitalPayment(orderId)` to `orders.service.ts`:
  - Sets `paymentStatus: 'payment_failed'`, `status: 'cancelled'`
  - No push notification — client already shows error

### Task 6 — Backend: Wire Up Payments Module (AC: 1, 4)
- [ ] 6.1 Create `backend/api/src/modules/payments/dto/initiate-payment.dto.ts` with class-validator
- [ ] 6.2 Register `PaymentsModule` in `app.module.ts`
- [ ] 6.3 Import `OrdersModule` in `PaymentsModule` (for confirmDigitalPayment/failDigitalPayment)
- [ ] 6.4 Update `OrdersModule` to export `OrdersService`

### Task 7 — API Client: Digital Payment Endpoints (AC: 1, 2, 3)
- [ ] 7.1 Add to `packages/api-client/src/index.ts`:
  - `initiatePayment(idToken, orderId, paymentMethod)` → calls `POST /api/v1/payments/initiate`
  - `getPaymentStatus(idToken, orderId)` → calls `GET /api/v1/payments/:orderId/status`

### Task 8 — Frontend: Payment Flow Hook (AC: 1, 2, 3)
- [ ] 8.1 Create `apps/customer/hooks/useDigitalPayment.ts`:
  - `initiatePayment` mutation — calls API, handles Paymob flow
  - `paymentStatus` query — polls every 3 seconds until confirmed/failed
  - Timeout: show Arabic error after 3s with no response
  - Retry: auto-retry up to 3 times, then show "فشل الدفع" message
- [ ] 8.2 Create `apps/customer/hooks/usePaymentStatus.ts`:
  - TanStack Query polling hook for `GET /api/v1/payments/:orderId/status`
  - Refetch every 3 seconds while status is `'pending_payment'`
  - Stop polling on `'payment_confirmed'` or `'payment_failed'`

### Task 9 — Frontend: Update Checkout for Digital Payments (AC: 1, 2, 3)
- [ ] 9.1 Update `apps/customer/app/(home)/checkout.tsx`:
  - When `paymentMethod` is `vodafone_cash` or `instapay`, after order creation: call `initiatePayment`
  - Show loading state with Arabic text: "جاري معالجة الدفع..."
  - On timeout: show error "فيه مشكلة في الدفع — حاول مرة تانية" + return to payment step
  - On failure after 3 retries: show "فشل الدفع — اختار طريقة دفع تانية" + return to payment step
  - On success: navigate to confirmation (same as COD flow)
- [ ] 9.2 Create `apps/customer/components/PaymentProcessingOverlay.tsx`:
  - Full-screen overlay with spinner + Arabic text
  - Shows retry progress (e.g., "محاولة 2 من 3")
  - Cancel button that returns to payment selection

### Task 10 — Backend Unit Tests (AC: 1, 2, 3, 4)
- [ ] 10.1 Create `backend/api/src/modules/payments/__tests__/paymob.service.spec.ts`:
  - Test authentication token caching
  - Test order registration
  - Test payment key generation
  - Test 3-second timeout handling
  - Test retry logic (3 retries, exponential backoff)
- [ ] 10.2 Create `backend/api/src/modules/payments/__tests__/payments.service.spec.ts`:
  - Test initiate payment flow
  - Test webhook handling (valid HMAC, invalid HMAC, replay protection)
  - Test InstaPay transaction reference validation (NFR-06.4)
  - Test payment status query
- [ ] 10.3 Create `backend/api/src/modules/payments/__tests__/payments.controller.spec.ts`:
  - Test IP whitelisting (allowed IPs pass, others get 403)
  - Test webhook endpoint with valid/invalid payloads
  - Test HMAC signature validation
- [ ] 10.4 Update `backend/api/src/modules/orders/__tests__/orders.service.spec.ts`:
  - Test createOrder with digital payment methods sets paymentStatus = 'pending_payment'
  - Test confirmDigitalPayment transition
  - Test failDigitalPayment transition

### Task 11 — E2E Tests (AC: 1, 2, 3, 4)
- [ ] 11.1 Create `backend/api/src/modules/payments/__tests__/payments.e2e-spec.ts`:
  - E2E: initiate Vodafone Cash payment → mock Paymob → webhook confirms → order confirmed
  - E2E: initiate InstaPay payment → mock Paymob → webhook confirms → order confirmed
  - E2E: payment timeout → retry → eventual success
  - E2E: all retries fail → order cancelled, customer sees error
  - E2E: webhook from non-whitelisted IP → 403
  - E2E: webhook with invalid HMAC → 401

## Dev Notes

### Architecture & Patterns
- **Payment Gateway**: Paymob (CBE-licensed) — handles Vodafone Cash wallet + InstaPay bank transfer
- **Integration Pattern**: Server-to-server. Backend calls Paymob API to register order + get payment token; client uses token with Paymob SDK/redirect.
- **Webhook-driven confirmation**: Orders with digital payment stay in `'pending_payment'` until Paymob webhook confirms. Never trust client-side callbacks for payment confirmation.
- **No card data stored**: PCI compliance — Paymob handles all sensitive payment data
- **HMAC validation**: Every webhook payload must be validated using `PAYMOB_HMAC_SECRET` with constant-time comparison
- **IP whitelisting**: Webhook endpoint MUST reject requests from non-Paymob IPs (defense in depth alongside HMAC)

### Security Requirements (CRITICAL)
- **HMAC + IP dual validation** on webhook — both must pass
- **Constant-time comparison** for HMAC to prevent timing attacks (use `crypto.timingSafeEqual`)
- **No order confirmation on unverified transactions** (NFR-06.4) — InstaPay transaction reference validated server-side
- **Paymob auth token** cached in Redis with TTL, never in code
- **Environment variables**: `PAYMOB_API_KEY`, `PAYMOB_HMAC_SECRET` never exposed to client

### Error Handling
- **3-second HTTP timeout** on all Paymob API calls (NFR-06.3)
- **3 retries with exponential backoff** (1s, 2s, 4s) within 60-second window
- **Arabic user-facing errors**: "فيه مشكلة في الدفع — حاول مرة تانية" (timeout), "فشل الدفع — اختار طريقة دفع تانية" (final failure)
- **Cart preservation**: On failure, customer returns to Step 2 (payment selection) with cart intact

### Paymob Integration Flow
```
1. Backend: POST https://accept.paymob.com/api/auth/tokens → authToken
2. Backend: POST https://accept.paymob.com/api/ecommerce/orders → paymobOrderId
3. Backend: POST https://accept.paymob.com/api/acceptance/payment_keys → paymentToken
4a. Vodafone Cash: POST wallet_pay with phone number → redirect URL
4b. InstaPay: Client uses paymentToken with Paymob iframe
5. Paymob: POST /api/v1/payments/webhook → confirms or rejects
6. Backend: update order paymentStatus to 'payment_confirmed' or 'payment_failed'
```

### Existing Code Dependencies
- `orders.service.ts` — has `createOrder()` method, already handles `paymentStatus` for COD
- `orders.controller.ts` — routes registered at root Controller with no prefix
- `OrdersModule` — imports PrismaModule + FirebaseModule. Already exports OrdersService
- `checkout.tsx` — has PaymentMethodOption type with `'vodafone_cash' | 'instapay'`
- `useCreateOrder.ts` — mutation hook, navigates to confirmation on success
- `PaymentMethod` type in shared-types: `'cash_on_delivery' | 'vodafone_cash' | 'instapay'`
- `api-client` — has `postAuthenticatedWithBody()` helper for authenticated POST requests

### Project Structure Notes
- Backend payments module: `backend/api/src/modules/payments/` (new module)
- Frontend hooks: `apps/customer/hooks/` (existing pattern)
- Shared types: `packages/shared-types/src/` (barrel export from index.ts)
- API client: `packages/api-client/src/index.ts` (single file pattern)
- Tests co-located in `__tests__/` folders

### Previous Story Learnings (from 4.1 + 4.2)
- Server-side price validation in `createOrder()` — never trust client amounts
- Prisma transaction for atomicity (order + items + status history)
- Push notification fire-and-forget pattern: `.catch(err => logger.error(...))`
- `paymentStatus` field already exists on Order model (added in Story 4.2)
- First-order coupon check INSIDE transaction to prevent TOCTOU race

### References
- [Source: _bmad-output/planning-artifacts/epics.md#Story 4.3] — Acceptance Criteria
- [Source: _bmad-output/planning-artifacts/architecture.md#Payments] — Paymob as payment gateway
- [Source: _bmad-output/planning-artifacts/architecture.md#Implementation Patterns] — API response wrapping, error format
- [Source: _bmad-output/planning-artifacts/prd.md#FR-04] — Payment requirements
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Checkout] — 3-tap checkout flow
- [Source: _bmad-output/planning-artifacts/epics.md#NFR-06.3] — Vodafone Cash timeout handling
- [Source: _bmad-output/planning-artifacts/epics.md#NFR-06.4] — InstaPay transaction reference validation

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.6

### Debug Log References

### Completion Notes List

- Code review completed 2026-04-29.
- **Fixed**: `main.ts` — added Express `trust proxy = 1` so `PaymobIpGuard` resolves the real client IP behind Nginx/load balancer (critical security fix for IP whitelisting).
- **Fixed**: `merchant-subscription.service.ts` — removed invalid `shipping_method` field from `PaymobBillingData` billing object (TS2353).
- **Fixed**: `payments.service.ts` — removed references to non-existent `customer.name` and `customer.email` fields on the `User` model; use static placeholders for Paymob billing data.
- **Fixed**: `payments.service.ts` return object — used conditional spreads to satisfy `exactOptionalPropertyTypes: true` for optional `redirectUrl` and `iframeId` fields.
- **Fixed**: `orders.service.ts` — removed explicit `paymentToken: undefined` / `paymobOrderId: undefined` from `createOrder` return to satisfy `exactOptionalPropertyTypes: true`.
- **Fixed**: `initiate-payment.dto.ts` — added definite assignment assertions (`!`) on DTO properties.
- **Added**: Task 10.4 tests in `create-order.service.spec.ts` — 3 new tests verifying `createOrder` sets `paymentStatus: 'pending_payment'` for `vodafone_cash` and `instapay`, and that FCM push is NOT sent for digital payments.
- E2E tests exist at `backend/api/test/story-4-3-vodafone-instapay-payment.e2e-spec.ts`.
- All 59 unit tests pass.
- Pre-existing failures in `merchant-orders` and `admin-orders` tests (missing `subscriptionService` mock) are not from this story.

### Change Log

| File | Change |
|------|--------|
| `backend/api/src/main.ts` | Added Express trust proxy config for PaymobIpGuard |
| `backend/api/src/modules/merchant-subscription/merchant-subscription.service.ts` | Removed invalid `shipping_method` from PaymobBillingData |
| `backend/api/src/modules/payments/payments.service.ts` | Removed customer.name/email refs; fixed exactOptionalPropertyTypes return |
| `backend/api/src/modules/payments/dto/initiate-payment.dto.ts` | Added `!` definite assignment assertions |
| `backend/api/src/modules/orders/orders.service.ts` | Removed explicit undefined optional fields from createOrder return |
| `backend/api/src/modules/orders/__tests__/create-order.service.spec.ts` | Added 3 digital payment tests (Task 10.4) |

### File List

- `backend/api/src/modules/payments/payments.module.ts`
- `backend/api/src/modules/payments/payments.controller.ts`
- `backend/api/src/modules/payments/payments.service.ts`
- `backend/api/src/modules/payments/paymob.service.ts`
- `backend/api/src/modules/payments/paymob.config.ts`
- `backend/api/src/modules/payments/dto/initiate-payment.dto.ts`
- `backend/api/src/modules/payments/guards/paymob-ip.guard.ts`
- `backend/api/src/modules/payments/utils/hmac-validator.ts`
- `backend/api/src/modules/payments/__tests__/paymob.service.spec.ts`
- `backend/api/src/modules/payments/__tests__/payments.service.spec.ts`
- `backend/api/src/modules/payments/__tests__/payments.controller.spec.ts`
- `backend/api/src/modules/payments/__tests__/hmac-validator.spec.ts`
- `backend/api/test/story-4-3-vodafone-instapay-payment.e2e-spec.ts`
- `backend/api/prisma/migrations/20260414210000_add_digital_payment_fields/`
- `packages/shared-types/src/digital-payment.types.ts`
- `packages/shared-types/src/checkout.types.ts` (paymentToken, paymobOrderId optional fields)
- `packages/shared-types/src/cod.types.ts` (PaymentStatus extended)
- `packages/api-client/src/index.ts` (initiatePayment, getPaymentStatus)
- `apps/customer/hooks/useDigitalPayment.ts`
- `apps/customer/hooks/usePaymentStatus.ts`
- `apps/customer/components/PaymentProcessingOverlay.tsx`
- `apps/customer/app/(home)/checkout.tsx` (digital payment flow)
