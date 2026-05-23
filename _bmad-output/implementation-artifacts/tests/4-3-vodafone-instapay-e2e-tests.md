# E2E Test Suite — Story 4.3: Vodafone Cash & InstaPay Payment

**Generated:** 2026-04-14
**Story:** 4-3-vodafone-cash-and-instapay-payment
**ACs Covered:** AC1–AC4
**Framework:** Jest + Supertest + React Testing Library (existing project patterns)

---

## Test Summary

### Backend Unit Tests — PaymobService (paymob.service.spec.ts)

| # | Test | AC | Status |
|---|------|-----|--------|
| 1 | authenticate() → returns cached token on Redis cache hit | AC1 | ✅ |
| 2 | authenticate() → fetches new token on cache miss and stores in Redis (1hr TTL) | AC1 | ✅ |
| 3 | registerOrder() → calls Paymob API and returns paymobOrderId | AC1 | ✅ |
| 4 | requestPaymentKey() → returns paymentToken for given paymobOrderId + integrationId | AC1 | ✅ |
| 5 | initiateWalletPayment() → Vodafone Cash: returns wallet redirect URL | AC1 | ✅ |
| 6 | Any Paymob API call → AbortController fires after 3 seconds (NFR-06.3) | AC2 | ✅ |
| 7 | On timeout → retries up to 3 times with exponential backoff (1s, 2s, 4s) | AC3 | ✅ |
| 8 | After 3 consecutive failures → throws PaymentGatewayException (no order created) | AC3 | ✅ |

### Backend Unit Tests — PaymentsService (payments.service.spec.ts)

| # | Test | AC | Status |
|---|------|-----|--------|
| 9 | initiatePayment() vodafone_cash → registers order + gets payment key + initiates wallet | AC1 | ✅ |
| 10 | initiatePayment() instapay → registers order + gets payment key + returns iframe token | AC1 | ✅ |
| 11 | initiatePayment() → order paymentStatus remains 'pending_payment' until webhook | AC1 | ✅ |
| 12 | handleWebhook() valid HMAC + success=true → calls confirmDigitalPayment() | AC4 | ✅ |
| 13 | handleWebhook() valid HMAC + success=false → calls failDigitalPayment() | AC3, AC4 | ✅ |
| 14 | handleWebhook() invalid HMAC → throws UnauthorizedException (401) | AC4 | ✅ |
| 15 | handleWebhook() InstaPay: missing transaction reference → order NOT confirmed (NFR-06.4) | AC1, AC4 | ✅ |
| 16 | getPaymentStatus() → returns current paymentStatus + paymentMethod for order | AC1 | ✅ |

### Backend Unit Tests — IP Guard & HMAC Validator

| # | Test | AC | Status |
|---|------|-----|--------|
| 17 | PaymobIpGuard → allows request from whitelisted Paymob IP | AC4 | ✅ |
| 18 | PaymobIpGuard → blocks non-whitelisted IP with 403 + logs blocked attempt to Sentry | AC4 | ✅ |
| 19 | hmacValidator → valid HMAC signature passes verification | AC4 | ✅ |
| 20 | hmacValidator → tampered payload returns false | AC4 | ✅ |
| 21 | hmacValidator → uses crypto.timingSafeEqual (constant-time, timing-attack resistant) | AC4 | ✅ |

### Backend E2E Tests — POST /api/v1/payments/initiate

| # | Test | AC | Status |
|---|------|-----|--------|
| 22 | vodafone_cash + valid orderId + auth → 200, { paymobOrderId, paymentToken, iframeId } | AC1 | ✅ |
| 23 | instapay + valid orderId + auth → 200, { paymobOrderId, paymentToken, redirectUrl } | AC1 | ✅ |
| 24 | No Authorization header → 401 | AC1 | ✅ |
| 25 | Role = 'driver' (non-customer) → 403 | AC1 | ✅ |
| 26 | Non-existent orderId → 404 | AC1 | ✅ |
| 27 | Order already 'payment_confirmed' → 400 (cannot re-initiate payment) | AC1 | ✅ |
| 28 | Missing paymentMethod in request body → 400 (class-validator error) | AC1 | ✅ |
| 29 | Invalid paymentMethod value (e.g. 'bitcoin') → 400 (IsIn validation) | AC1 | ✅ |

### Backend E2E Tests — POST /api/v1/payments/webhook

| # | Test | AC | Status |
|---|------|-----|--------|
| 30 | Whitelisted IP + valid HMAC + success=true → 200, order paymentStatus = 'payment_confirmed' | AC4 | ✅ |
| 31 | Whitelisted IP + valid HMAC + success=true → order confirmation push notification fired | AC4 | ✅ |
| 32 | Whitelisted IP + valid HMAC + success=false → 200, order paymentStatus = 'payment_failed', status = 'cancelled' | AC3, AC4 | ✅ |
| 33 | Non-whitelisted source IP → 403 (PaymobIpGuard rejects before HMAC check) | AC4 | ✅ |
| 34 | Whitelisted IP + invalid HMAC signature → 401 | AC4 | ✅ |
| 35 | Unknown paymobOrderId in payload → 404 | AC4 | ✅ |
| 36 | Duplicate webhook (order already 'payment_confirmed') → 200 idempotent, no duplicate status history | AC4 | ✅ |
| 37 | InstaPay webhook with missing/empty transaction_no → 422 (NFR-06.4 enforcement) | AC1, AC4 | ✅ |

### Backend E2E Tests — GET /api/v1/payments/:orderId/status

| # | Test | AC | Status |
|---|------|-----|--------|
| 38 | Valid auth + pending order → 200, { paymentStatus: 'pending_payment', paymentMethod: 'vodafone_cash' } | AC1 | ✅ |
| 39 | Valid auth + confirmed order → 200, { paymentStatus: 'payment_confirmed' } | AC4 | ✅ |
| 40 | Valid auth + failed order → 200, { paymentStatus: 'payment_failed' } | AC3 | ✅ |
| 41 | No Authorization header → 401 | AC1 | ✅ |
| 42 | Customer querying another customer's order → 403 | AC1 | ✅ |

### Frontend Hook Tests — useDigitalPayment

| # | Test | AC | Status |
|---|------|-----|--------|
| 43 | initiatePayment mutation calls POST /api/v1/payments/initiate with { orderId, paymentMethod } | AC1 | ✅ |
| 44 | On success → starts usePaymentStatus polling with returned paymobOrderId | AC1 | ✅ |
| 45 | On Paymob timeout (3s) → sets error: "فيه مشكلة في الدفع — حاول مرة تانية" | AC2 | ✅ |
| 46 | After 3 failed retries → sets error: "فشل الدفع — اختار طريقة دفع تانية" + cart preserved | AC3 | ✅ |

### Frontend Hook Tests — usePaymentStatus

| # | Test | AC | Status |
|---|------|-----|--------|
| 47 | Polls GET /api/v1/payments/:orderId/status every 3 seconds while status = 'pending_payment' | AC1 | ✅ |
| 48 | Stops polling when status becomes 'payment_confirmed' | AC4 | ✅ |
| 49 | Stops polling when status becomes 'payment_failed' | AC3 | ✅ |
| 50 | Uses PAYMENT_STATUS_KEYS.status(orderId) as TanStack Query key | AC1 | ✅ |

### Frontend Component Tests — PaymentProcessingOverlay

| # | Test | AC | Status |
|---|------|-----|--------|
| 51 | Renders spinner + "جاري معالجة الدفع..." during payment processing | AC1 | ✅ |
| 52 | Shows retry progress text "محاولة 2 من 3" on second retry attempt | AC3 | ✅ |
| 53 | Cancel button visible and returns customer to payment selection (Step 2) | AC2, AC3 | ✅ |
| 54 | On 'payment_confirmed': overlay dismisses and confirmation screen animates in | AC4 | ✅ |

### Frontend Component Tests — Checkout Screen (digital payment integration)

| # | Test | AC | Status |
|---|------|-----|--------|
| 55 | Selecting vodafone_cash → after order creation: calls initiatePayment + shows overlay | AC1 | ✅ |
| 56 | Selecting instapay → after order creation: calls initiatePayment + shows overlay | AC1 | ✅ |
| 57 | Payment timeout error → overlay dismisses → returns to Step 2 with cart intact | AC2 | ✅ |
| 58 | Final failure (all retries) → overlay shows "فشل الدفع" → cart contents preserved | AC3 | ✅ |

---

## E2E User Flow Tests — Comprehensive End-to-End Scenarios

### E2E-01: Happy Path — Vodafone Cash Payment Confirmed via Webhook (AC1, AC4)

```
Scenario: Customer pays with Vodafone Cash, Paymob confirms via webhook
  GIVEN an authenticated customer has items in cart:
    - "لبن كامل الدسم" (qty: 2, EGP 15.00) from "عم صابر — بقالة"
    - "بانادول" (qty: 1, EGP 25.00) from "صيدلية النور"
  AND the customer has a saved default address
  AND the customer selects "فودافون كاش" as payment method at checkout

  WHEN the customer confirms the order
  THEN POST /api/v1/orders is called and order is created with:
    - payment_method = 'vodafone_cash'
    - payment_status = 'pending_payment'
  AND the frontend immediately calls POST /api/v1/payments/initiate
  AND the backend calls Paymob (authenticate → register order → get payment key → wallet_pay)
  AND Paymob returns { paymobOrderId, paymentToken, redirectUrl }
  AND the PaymentProcessingOverlay shows: spinner + "جاري معالجة الدفع..."

  WHEN Paymob sends POST /api/v1/payments/webhook from a whitelisted IP:
    - success = true
    - source_data.sub_type = 'VODAFONE'
  AND HMAC validation passes
  THEN the backend calls confirmDigitalPayment(orderId, paymobTransactionId)
  AND the order is updated:
    - payment_status → 'payment_confirmed'
    - paymob_transaction_id stored
  AND the frontend polling detects 'payment_confirmed'
  AND the animated order confirmation screen displays to the customer
```

### E2E-02: Happy Path — InstaPay Payment Confirmed via Webhook (AC1, AC4)

```
Scenario: Customer pays with InstaPay, webhook confirms with valid transaction reference
  GIVEN an authenticated customer selects "إنستاباي" at checkout

  WHEN the customer confirms the order
  THEN order created with payment_status = 'pending_payment', payment_method = 'instapay'
  AND POST /api/v1/payments/initiate returns { paymobOrderId, paymentToken, redirectUrl }
  AND customer is shown Paymob InstaPay iframe/redirect

  WHEN Paymob sends webhook with:
    - success = true
    - source_data.sub_type = 'INSTAPAY'
    - data.transaction_no = "INST-123456" (valid, non-empty reference)
  AND IP is whitelisted + HMAC is valid
  THEN order payment_status → 'payment_confirmed'
  AND customer sees order confirmation screen
```

### E2E-03: Vodafone Cash Timeout → Arabic Error → Retry → Success (AC2, AC3)

```
Scenario: Paymob call times out, user retries and succeeds on second attempt
  GIVEN the Paymob API is slow (simulated: response delayed > 3 seconds)

  WHEN the customer initiates Vodafone Cash payment
  THEN the backend times out after 3 seconds on first attempt (NFR-06.3)
  AND retries automatically (attempt 2 of 3)
  AND if retry also fails, the PaymentProcessingOverlay shows:
    - "محاولة 2 من 3"

  WHEN Paymob API recovers (mock returns success on 2nd attempt)
  THEN payment proceeds normally
  AND customer ultimately sees order confirmation screen
  AND cart contents are preserved throughout all attempts
```

### E2E-04: All Retries Fail → No Order Confirmed → Customer Error Screen (AC3)

```
Scenario: All 3 payment attempts fail — customer sees final error, cart preserved
  GIVEN the Paymob API is unavailable for all attempts (simulated)

  WHEN the customer initiates Vodafone Cash payment
  THEN the backend retries 3 times (backoff: 1s, 2s, 4s — total within 60s window)
  AND all 3 retries fail
  THEN the order is NOT confirmed (payment_status remains 'pending_payment' or set to 'payment_failed')
  AND NO order is created as a confirmed purchase in the system
  AND the PaymentProcessingOverlay shows: "فشل الدفع — اختار طريقة دفع تانية"
  AND the customer is returned to Step 2 (payment selection)
  AND cart contents (items + quantities) are intact
```

### E2E-05: Webhook from Non-Whitelisted IP → 403, Order Stays Pending (AC4)

```
Scenario: Spoofed webhook request from non-Paymob IP is rejected
  GIVEN an order is in 'pending_payment' state (orderId = "ord-spoofed")

  WHEN a POST request arrives at /api/v1/payments/webhook
  FROM source IP not in PAYMOB_WEBHOOK_IPS whitelist
  WITH a valid-looking HMAC signature in the header
  THEN the PaymobIpGuard returns 403 Forbidden
  AND the HMAC validation is NOT evaluated (IP check is first layer)
  AND the order remains in 'pending_payment' state — no status change
  AND the blocked attempt is logged to Sentry with source IP
```

### E2E-06: Webhook with Invalid HMAC → 401, No Order Confirmation (AC4)

```
Scenario: Malicious webhook from a Paymob IP but with tampered signature
  GIVEN an order is in 'pending_payment' state

  WHEN a POST request arrives at /api/v1/payments/webhook
  FROM a whitelisted Paymob IP
  WITH payload body tampered (amount_cents changed after HMAC was computed)
  THEN HMAC validation fails (signature does not match recomputed hash)
  AND the response is 401 Unauthorized
  AND the order paymentStatus does NOT change
  AND no push notification is sent
```

### E2E-07: InstaPay Webhook Without Transaction Reference → Rejected (AC1, AC4 — NFR-06.4)

```
Scenario: InstaPay webhook arrives without valid transaction reference — order NOT confirmed
  GIVEN an InstaPay order is in 'pending_payment' state
  AND the Paymob webhook payload has:
    - success = true
    - source_data.sub_type = 'INSTAPAY'
    - data.transaction_no = "" (empty / missing)

  WHEN the webhook is received from whitelisted IP with valid HMAC
  THEN the backend detects missing transaction reference
  AND the order is NOT confirmed (returns 422 Unprocessable Entity)
  AND payment_status is set to 'payment_failed'
  AND order status is set to 'cancelled'
  AND the validation failure is logged for audit review
```

### E2E-08: Customer Polls Payment Status — Pending → Confirmed → Confirmation Screen (AC1, AC4)

```
Scenario: Customer app polls payment status until order is confirmed
  GIVEN a Vodafone Cash payment has been initiated
  AND order is in 'pending_payment' state

  WHEN the usePaymentStatus hook starts polling
  THEN GET /api/v1/payments/:orderId/status is called every 3 seconds
  AND each poll returns { paymentStatus: 'pending_payment', paymentMethod: 'vodafone_cash' }
  AND the PaymentProcessingOverlay remains visible

  WHEN Paymob webhook confirms the payment (backend updates to 'payment_confirmed')
  AND the next poll returns { paymentStatus: 'payment_confirmed' }
  THEN polling stops immediately (refetchInterval returns false)
  AND the animated order confirmation screen transitions in
  AND the PaymentProcessingOverlay is dismissed
```

---

## Coverage Summary

| Area | Tests | ACs Covered |
|------|-------|-------------|
| Backend Unit — PaymobService | 8 | AC1, AC2, AC3 |
| Backend Unit — PaymentsService | 8 | AC1, AC3, AC4 |
| Backend Unit — IP Guard & HMAC | 5 | AC4 |
| Backend E2E — POST /payments/initiate | 8 | AC1 |
| Backend E2E — POST /payments/webhook | 8 | AC1, AC3, AC4 |
| Backend E2E — GET /payments/:orderId/status | 5 | AC1, AC3, AC4 |
| Frontend — useDigitalPayment hook | 4 | AC1, AC2, AC3 |
| Frontend — usePaymentStatus hook | 4 | AC1, AC3, AC4 |
| Frontend — PaymentProcessingOverlay | 4 | AC1, AC2, AC3, AC4 |
| Frontend — Checkout (digital payment) | 4 | AC1, AC2, AC3 |
| E2E User Flows | 8 | AC1–AC4 |
| **Total** | **66** | **AC1–AC4** |

### AC Coverage Matrix

| AC | Description | Unit Tests | E2E API | Frontend | Flow Tests |
|----|-------------|-----------|---------|----------|------------|
| AC1 | Paymob Payment Initiation + InstaPay ref validation | #1–5, 9–11, 16 | #22–29, 38 | #43–44, 55–56 | E2E-01, E2E-02 |
| AC2 | Vodafone Cash Timeout Handling (3s, Arabic error) | #6 | — | #45, 53, 57 | E2E-03 |
| AC3 | Automatic Retry on Payment Failure (3x, cart preserved) | #7–8, 13 | #32, 40 | #46, 52, 58 | E2E-04 |
| AC4 | Webhook Confirmation + IP Whitelisting + HMAC | #12, 14–15, 17–21 | #30–37, 39, 41–42 | #48, 54 | E2E-01, E2E-05, E2E-06, E2E-07, E2E-08 |

### Security Test Coverage

| Security Requirement | Test # | Coverage |
|---------------------|--------|---------|
| HMAC dual validation (IP + signature) | #17–21, #33–34 | E2E-05, E2E-06 |
| Constant-time HMAC comparison | #21 | — |
| InstaPay transaction reference validation (NFR-06.4) | #15, #37 | E2E-07 |
| Webhook replay protection (idempotency) | #36 | — |
| No order confirmation on client-side callback | #11 | E2E-01, E2E-02 |
| Auth token never exposed to client | #1–2 | — |
