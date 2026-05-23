# E2E Test Suite — Story 4.2: Cash on Delivery Payment

**Generated:** 2026-04-14
**Story:** 4-2-cash-on-delivery-payment
**ACs Covered:** AC1–AC5
**Framework:** Jest + React Testing Library + Supertest (existing project patterns)

---

## Test Summary

### Backend API Tests — COD Order Creation (orders.service.ts)

| # | Test | AC | Status |
|---|------|-----|--------|
| 1 | COD order creation → paymentStatus = 'pending_cash' | AC1 | ✅ |
| 2 | COD order creation → response includes cashAmountDue = totalAmount | AC1 | ✅ |
| 3 | Non-COD order creation → paymentStatus = null | AC1 | ✅ |
| 4 | COD order → payment_method persisted as 'cash_on_delivery' | AC1 | ✅ |

### Backend API Tests — Cash Delivery Confirmation (orders.service.ts)

| # | Test | AC | Status |
|---|------|-----|--------|
| 5 | Valid COD delivery → order status transitions to 'delivered' | AC3 | ✅ |
| 6 | Valid COD delivery → paymentStatus transitions to 'cash_collected' | AC3 | ✅ |
| 7 | Valid COD delivery → cashCollectedAmount, cashCollectedAt persisted | AC3 | ✅ |
| 8 | Valid COD delivery → cashCollectedByDriverId = authenticated driver | AC3 | ✅ |
| 9 | Valid COD delivery → order_status_history record created (from → to) | AC3 | ✅ |
| 10 | Exact amount match → cashDiscrepancy: false | AC5 | ✅ |
| 11 | Amount mismatch (collected > due) → cashDiscrepancy: true, still records | AC5 | ✅ |
| 12 | Amount mismatch (collected < due) → cashDiscrepancy: true, still records | AC5 | ✅ |
| 13 | Tiny rounding diff ≤ 0.01 → cashDiscrepancy: false | AC5 | ✅ |
| 14 | Non-COD order → throws BadRequestException | AC3 | ✅ |
| 15 | Already delivered order → throws BadRequestException | AC3 | ✅ |
| 16 | Cancelled order → throws BadRequestException | AC3 | ✅ |
| 17 | Order not found → throws NotFoundException | AC3 | ✅ |

### Backend API Tests — Order Detail with COD Info (orders.service.ts)

| # | Test | AC | Status |
|---|------|-----|--------|
| 18 | COD order detail → cashCollection: { required: true, amount: totalAmount } | AC2 | ✅ |
| 19 | Non-COD order detail → cashCollection: { required: false, amount: 0 } | AC2 | ✅ |
| 20 | COD order → response includes paymentMethod: 'cash_on_delivery' | AC2 | ✅ |
| 21 | COD order → cashAmountDue matches order totalAmount | AC2 | ✅ |

### Backend E2E Tests — POST /api/v1/orders/:orderId/confirm-cash-delivery

| # | Test | AC | Status |
|---|------|-----|--------|
| 22 | POST confirm-cash-delivery valid COD → 200, status 'delivered' | AC3 | ✅ |
| 23 | POST confirm-cash-delivery without auth → 401 | AC3 | ✅ |
| 24 | POST confirm-cash-delivery non-driver role → 403 (DriverGuard) | AC3 | ✅ |
| 25 | POST confirm-cash-delivery non-COD order → 400 | AC3 | ✅ |
| 26 | POST confirm-cash-delivery already delivered → 400 | AC3 | ✅ |
| 27 | POST confirm-cash-delivery missing cashCollectedAmount → 400 (validation) | AC3 | ✅ |
| 28 | POST confirm-cash-delivery negative amount → 400 (validation) | AC5 | ✅ |
| 29 | POST confirm-cash-delivery amount mismatch → 200, cashDiscrepancy: true | AC5 | ✅ |
| 30 | POST confirm-cash-delivery exact amount → 200, cashDiscrepancy: false | AC5 | ✅ |

### Backend E2E Tests — GET /api/v1/orders/:orderId

| # | Test | AC | Status |
|---|------|-----|--------|
| 31 | GET order detail for COD → includes cashCollection object | AC2 | ✅ |
| 32 | GET order detail for non-COD → cashCollection.required = false | AC2 | ✅ |
| 33 | GET order detail without auth → 401 | AC2 | ✅ |
| 34 | GET order detail for other user's order → 403 | AC2 | ✅ |

### Frontend Hook Tests — useOrderDetail

| # | Test | AC | Status |
|---|------|-----|--------|
| 35 | Fetches order detail via GET /api/v1/orders/:orderId | AC4 | ✅ |
| 36 | Returns cashCollection for COD orders | AC2, AC4 | ✅ |
| 37 | Uses ORDER_KEYS.detail(orderId) as query key | AC4 | ✅ |
| 38 | Error state captured and returned | AC4 | ✅ |

### Frontend Component Tests — OrderConfirmationScreen (COD messaging)

| # | Test | AC | Status |
|---|------|-----|--------|
| 39 | COD order → shows "جهّز [X] ج.م عند الاستلام" banner | AC1 | ✅ |
| 40 | COD banner uses 💵 icon | AC1 | ✅ |
| 41 | COD banner styled with Terracotta Gold background, white text | AC1 | ✅ |
| 42 | Non-COD order → no cash preparation banner shown | AC1 | ✅ |
| 43 | Cash amount matches order totalAmount | AC1 | ✅ |

### Frontend Component Tests — Order Detail Screen (COD badge)

| # | Test | AC | Status |
|---|------|-----|--------|
| 44 | COD order → shows badge "💵 كاش عند الاستلام — جهّز [X] ج.م" | AC4 | ✅ |
| 45 | COD badge uses surfaceVariant background | AC4 | ✅ |
| 46 | Non-COD order → no COD badge displayed | AC4 | ✅ |
| 47 | Order status displayed correctly | AC4 | ✅ |
| 48 | Items summary shown | AC4 | ✅ |
| 49 | Delivery info displayed | AC4 | ✅ |

---

## E2E User Flow Tests — Comprehensive End-to-End Scenarios

### E2E-01: Happy Path — COD Order Creation with Cash Amount Display (AC1, AC2)

```
Scenario: Customer creates COD order and sees cash preparation message
  GIVEN the authenticated customer has items in cart:
    - "لبن كامل الدسم" (qty: 2, EGP 15.00) from "عم صابر — بقالة"
    - "بانادول" (qty: 1, EGP 25.00) from "صيدلية النور"
  AND the customer is a returning customer (delivery fee = 15.00)
  AND the customer has a saved default address

  WHEN the customer completes checkout with payment_method = 'cash_on_delivery'
  THEN POST /api/v1/orders is called with paymentMethod: 'cash_on_delivery'
  AND the backend creates order with:
    - payment_method = 'cash_on_delivery'
    - payment_status = 'pending_cash'
    - cashAmountDue = 70.00 (= 30.00 + 25.00 + 15.00 delivery)
  AND the response includes cashAmountDue: 70.00

  THEN the order confirmation screen shows:
    - "طلبك اتبعت! 🎉" animation
    - Prominent COD banner: "💵 جهّز ٧٠.٠٠ ج.م عند الاستلام"
    - Banner has Terracotta Gold background with white text and 💵 icon
    - Order number displayed
```

### E2E-02: Driver Views COD Order with Cash Collection Info (AC2)

```
Scenario: Driver fetches COD order and sees cash collection details
  GIVEN a COD order exists with:
    - orderId = "ord-123"
    - totalAmount = 85.50
    - payment_method = 'cash_on_delivery'
    - payment_status = 'pending_cash'
  AND a driver is assigned to this order

  WHEN the driver calls GET /api/v1/orders/ord-123
  THEN the response includes:
    - paymentMethod: 'cash_on_delivery'
    - cashCollection: { required: true, amount: 85.50 }
  AND the driver knows to collect EGP 85.50 in cash at delivery
```

### E2E-03: Driver Confirms Cash Delivery — Exact Amount (AC3, AC5)

```
Scenario: Driver delivers COD order and collects exact cash amount
  GIVEN a COD order "ord-456" exists with:
    - status = 'out_for_delivery' (or ready for delivery)
    - payment_method = 'cash_on_delivery'
    - payment_status = 'pending_cash'
    - totalAmount = 70.00
  AND the authenticated driver is assigned to this order

  WHEN the driver calls POST /api/v1/orders/ord-456/confirm-cash-delivery
  WITH body: { cashCollectedAmount: 70.00 }
  THEN the response is 200 OK with:
    - orderId: "ord-456"
    - status: 'delivered'
    - paymentStatus: 'cash_collected'
    - cashCollectedAmount: 70.00
    - cashDiscrepancy: false
  AND the order record is updated:
    - status → 'delivered'
    - payment_status → 'cash_collected'
    - cash_collected_amount = 70.00
    - cash_collected_at = current timestamp
    - cash_collected_by_driver_id = driver's userId
  AND order_status_history has a new record: from_status → to_status
  AND no electronic payment step was needed
```

### E2E-04: Driver Confirms Cash Delivery — Amount Mismatch (AC5)

```
Scenario: Driver collects different amount than order total (customer gave rounded amount)
  GIVEN a COD order "ord-789" exists with:
    - payment_method = 'cash_on_delivery'
    - payment_status = 'pending_cash'
    - totalAmount = 67.50
  AND the authenticated driver is assigned

  WHEN the driver calls POST /api/v1/orders/ord-789/confirm-cash-delivery
  WITH body: { cashCollectedAmount: 70.00 }
  THEN the response is 200 OK with:
    - status: 'delivered'
    - paymentStatus: 'cash_collected'
    - cashCollectedAmount: 70.00
    - cashDiscrepancy: true
  AND the order is still recorded as delivered (cash is accepted regardless)
  AND the discrepancy is flagged for admin reconciliation review
  AND |70.00 - 67.50| = 2.50 > 0.01, so cashDiscrepancy = true
```

### E2E-05: COD Order Tracking Badge on Customer App (AC4)

```
Scenario: Customer views active COD order with badge
  GIVEN a COD order "ord-abc" exists with:
    - payment_method = 'cash_on_delivery'
    - payment_status = 'pending_cash'
    - totalAmount = 55.00
    - status = 'accepted'
  AND the authenticated customer owns this order

  WHEN the customer opens the order detail screen for "ord-abc"
  THEN the order detail screen renders:
    - Order status: "accepted"
    - COD badge visible: "💵 كاش عند الاستلام — جهّز ٥٥.٠٠ ج.م"
    - Badge uses surfaceVariant background with cash icon
    - Badge is clearly distinguishable from digital payment orders
  AND items summary and delivery info are displayed
```

### E2E-06: Non-COD Order Has No Cash Badge (AC4 — negative case)

```
Scenario: Customer views a Vodafone Cash order — no COD badge
  GIVEN an order exists with:
    - payment_method = 'vodafone_cash'
    - payment_status = null
  AND the authenticated customer owns this order

  WHEN the customer opens the order detail screen
  THEN no COD badge is displayed
  AND no "جهّز المبلغ" message appears
  AND cashCollection.required = false in the API response
```

### E2E-07: Confirm Cash Delivery on Non-COD Order — Rejected (AC3 — negative)

```
Scenario: Driver tries to confirm cash delivery on a Vodafone Cash order
  GIVEN an order "ord-xyz" exists with:
    - payment_method = 'vodafone_cash'
    - status = 'out_for_delivery'

  WHEN the driver calls POST /api/v1/orders/ord-xyz/confirm-cash-delivery
  WITH body: { cashCollectedAmount: 50.00 }
  THEN the response is 400 Bad Request
  AND error message indicates order is not a COD order
  AND no status changes occur on the order
```

### E2E-08: Confirm Cash Delivery on Already Delivered Order — Rejected (AC3 — idempotency)

```
Scenario: Driver double-submits cash delivery confirmation
  GIVEN a COD order "ord-double" that was already delivered:
    - status = 'delivered'
    - payment_status = 'cash_collected'

  WHEN the driver calls POST /api/v1/orders/ord-double/confirm-cash-delivery
  WITH body: { cashCollectedAmount: 60.00 }
  THEN the response is 400 Bad Request
  AND error message indicates order is already delivered
  AND no duplicate status history records created
```

### E2E-09: Confirm Cash Delivery on Cancelled Order — Rejected (AC3 — edge case)

```
Scenario: Driver tries to confirm delivery on a cancelled order
  GIVEN a COD order "ord-cancel" with status = 'cancelled'

  WHEN the driver calls POST /api/v1/orders/ord-cancel/confirm-cash-delivery
  WITH body: { cashCollectedAmount: 45.00 }
  THEN the response is 400 Bad Request
  AND error message indicates order is cancelled
  AND no status changes occur
```

### E2E-10: Tiny Rounding Difference ≤ 0.01 — No Discrepancy Flag (AC5 — edge case)

```
Scenario: Collected amount differs by ≤ 0.01 EGP (rounding tolerance)
  GIVEN a COD order with totalAmount = 50.005 (after decimal rounding)

  WHEN the driver confirms with cashCollectedAmount = 50.00
  AND |50.00 - 50.005| = 0.005 ≤ 0.01
  THEN cashDiscrepancy = false (within tolerance)
  AND order is delivered normally
```

### E2E-11: Unauthorized Cash Delivery Confirmation (AC3 — security)

```
Scenario: Unauthenticated request to confirm cash delivery
  WHEN an unauthenticated client calls POST /api/v1/orders/ord-123/confirm-cash-delivery
  THEN the response is 401 Unauthorized

Scenario: Customer (non-driver) tries to confirm cash delivery
  GIVEN the authenticated user has role = 'customer'
  WHEN they call POST /api/v1/orders/ord-123/confirm-cash-delivery
  THEN the response is 403 Forbidden (DriverGuard blocks non-driver roles)
```

---

## Coverage Summary

| Area | Tests | ACs Covered |
|------|-------|-------------|
| Backend — COD Order Creation | 4 | AC1 |
| Backend — Cash Delivery Confirmation | 13 | AC3, AC5 |
| Backend — Order Detail COD Info | 4 | AC2 |
| Backend E2E — confirm-cash-delivery | 9 | AC3, AC5 |
| Backend E2E — GET order detail | 4 | AC2 |
| Frontend — useOrderDetail hook | 4 | AC2, AC4 |
| Frontend — Order Confirmation (COD) | 5 | AC1 |
| Frontend — Order Detail (COD badge) | 6 | AC4 |
| E2E User Flows | 11 | AC1–AC5 |
| **Total** | **60** | **AC1–AC5** |

### AC Coverage Matrix

| AC | Description | Unit Tests | E2E API | Frontend | Flow Tests |
|----|-------------|-----------|---------|----------|------------|
| AC1 | COD Order Creation & Cash Display | #1–4 | — | #39–43 | E2E-01 |
| AC2 | Driver Cash Collection Info | #18–21 | #31–34 | #35–38 | E2E-02 |
| AC3 | Cash Delivery Confirmation | #5–9, 14–17 | #22–27 | — | E2E-03, 07, 08, 09 |
| AC4 | COD Order Tracking Badge | — | — | #44–49 | E2E-05, 06 |
| AC5 | Cash Amount Validation | #10–13 | #28–30 | — | E2E-04, 10 |
