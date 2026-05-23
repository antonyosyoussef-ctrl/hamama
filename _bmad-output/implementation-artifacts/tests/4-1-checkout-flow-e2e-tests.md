# E2E Test Suite — Story 4.1: Checkout Flow — Location Confirm & Payment Selection

**Generated:** 2026-04-14
**Story:** 4-1-checkout-flow-location-confirm-and-payment-selection
**ACs Covered:** AC1–AC12
**Framework:** Jest + React Testing Library + Supertest (existing project patterns)

---

## Test Summary

### Backend API Tests — Order Creation (orders.service.ts)

| # | Test | AC | Status |
|---|------|-----|--------|
| 1 | Valid order creation → returns orderId, status 'pending', ETA range | AC2 | ✅ |
| 2 | First-order coupon → delivery fee = 0, firstOrderCouponApplied: true | AC4 | ✅ |
| 3 | Returning customer → delivery fee = 15 EGP, firstOrderCouponApplied: false | AC4 | ✅ |
| 4 | Invalid delivery address (not owned) → BadRequestException | AC2 | ✅ |
| 5 | Unavailable product → BadRequestException with PRODUCT_UNAVAILABLE | AC2 | ✅ |
| 6 | Inactive merchant → BadRequestException with MERCHANT_INACTIVE | AC2 | ✅ |
| 7 | Merchant count > 3 → BadRequestException with TOO_MANY_MERCHANTS | AC2 | ✅ |
| 8 | Neighborhood mismatch → BadRequestException with NEIGHBORHOOD_MISMATCH | AC2 | ✅ |
| 9 | order_status_history record created with null → 'pending' | AC2 | ✅ |
| 10 | Server-side price recalculation (client sends wrong price → server uses DB price) | AC2 | ✅ |
| 11 | Product merchantId mismatch → BadRequestException with MERCHANT_PRODUCT_MISMATCH | AC2 | ✅ |
| 12 | No previous orders → isFirstOrder returns true | AC4 | ✅ |
| 13 | Has cancelled orders only → isFirstOrder returns true | AC4 | ✅ |
| 14 | Has one delivered order → isFirstOrder returns false | AC4 | ✅ |
| 15 | Concurrent double-submit: first-order check inside transaction prevents race condition | AC4 | ✅ |

### Backend API Tests — First-Order Eligibility Endpoint

| # | Test | AC | Status |
|---|------|-----|--------|
| 16 | GET /customers/me/first-order-eligible → { eligible: true } for new customer | AC4 | ✅ |
| 17 | GET /customers/me/first-order-eligible → { eligible: false } for returning customer | AC4 | ✅ |
| 18 | GET /customers/me/first-order-eligible without auth → 401 | AC4 | ✅ |

### Backend E2E Tests — POST /api/v1/orders

| # | Test | AC | Status |
|---|------|-----|--------|
| 19 | POST /orders valid payload → 201, returns orderId + status 'pending' | AC2 | ✅ |
| 20 | POST /orders without auth → 401 | AC2 | ✅ |
| 21 | POST /orders with wrong neighborhood_id → 400 | AC2 | ✅ |
| 22 | POST /orders with unavailable product → 400 | AC2 | ✅ |
| 23 | POST /orders with inactive merchant → 400 | AC2 | ✅ |
| 24 | POST /orders first order → delivery fee = 0 | AC4 | ✅ |
| 25 | POST /orders returning customer → delivery fee = 15 | AC4 | ✅ |
| 26 | POST /orders with decimal quantity → 400 (IsInt validation) | AC2 | ✅ |
| 27 | POST /orders with invalid paymentMethod → 400 (IsIn validation) | AC8 | ✅ |
| 28 | Verify order_status_history row created | AC2 | ✅ |

### Frontend Hook Tests — useCreateOrder

| # | Test | AC | Status |
|---|------|-----|--------|
| 29 | Success: clears cart via useCartStore.clear() | AC2 | ✅ |
| 30 | Success: invalidates ORDER_KEYS.all queries | AC2 | ✅ |
| 31 | Success: navigates to order-confirmation with correct params | AC2 | ✅ |
| 32 | Error: captures exception to Sentry | AC10 | ✅ |
| 33 | Error: returns error object for inline banner | AC10 | ✅ |
| 34 | Not authenticated → throws Error | AC2 | ✅ |

### Frontend Hook Tests — useFirstOrderEligibility

| # | Test | AC | Status |
|---|------|-----|--------|
| 35 | Returns isFirstOrder: true for eligible customer | AC4 | ✅ |
| 36 | Returns isFirstOrder: false for returning customer | AC4 | ✅ |
| 37 | Uses ORDER_KEYS.firstOrderEligible as query key | AC4 | ✅ |
| 38 | Caches result for 5 minutes (staleTime) | AC4 | ✅ |

### Frontend Component Tests — CheckoutScreen

| # | Test | AC | Status |
|---|------|-----|--------|
| 39 | Renders 3-step indicator (الموقع, الدفع, التأكيد) | AC1 | ✅ |
| 40 | Step 1: shows active address label and neighborhood | AC1, AC7 | ✅ |
| 41 | Step 1: "صح ده مكانك؟" button advances to Step 2 | AC1 | ✅ |
| 42 | Step 1: "تغيير العنوان" opens AddressSelectionSheet | AC7 | ✅ |
| 43 | Step 1: no addresses → shows "إضافة عنوان جديد" | AC7 | ✅ |
| 44 | Step 1: loading state shows ActivityIndicator | AC1 | ✅ |
| 45 | Step 1: confirm disabled when no address selected | AC12 | ✅ |
| 46 | Step 2: renders 3 payment options (COD, Vodafone Cash, InstaPay) | AC8 | ✅ |
| 47 | Step 2: COD pre-selected as default | AC8 | ✅ |
| 48 | Step 2: selecting option highlights with Terracotta Gold border | AC8 | ✅ |
| 49 | Step 2: "التالي" button advances to Step 3 | AC8 | ✅ |
| 50 | Step 2: min 48dp tap targets on payment cards | AC8 | ✅ |
| 51 | Step 3: shows cart items via MultiShopCartSummary | AC9 | ✅ |
| 52 | Step 3: shows delivery fee "١٥.٠٠ ج.م" for returning customer | AC6 | ✅ |
| 53 | Step 3: shows "مجاناً 🎁" delivery fee for first-order | AC4 | ✅ |
| 54 | Step 3: first-order coupon banner visible | AC4 | ✅ |
| 55 | Step 3: grand total displayed in titleLarge bold | AC9 | ✅ |
| 56 | Step 3: failed delivery policy text visible | AC5 | ✅ |
| 57 | Step 3: "تأكيد الطلب" button triggers submitOrder | AC2 | ✅ |
| 58 | Step 3: button shows spinner during submission | AC12 | ✅ |
| 59 | Step 3: button disabled during submission (prevent double-submit) | AC12 | ✅ |
| 60 | Step 3: error banner shows on failure | AC10 | ✅ |
| 61 | Step 3: state preserved after error (no re-enter location/payment) | AC10 | ✅ |
| 62 | Empty cart → redirects back | AC11 | ✅ |
| 63 | Back button from Step 2 returns to Step 1 | AC1 | ✅ |
| 64 | Back button from Step 1 navigates out of checkout | AC1 | ✅ |

### Frontend Component Tests — AddressSelectionSheet

| # | Test | AC | Status |
|---|------|-----|--------|
| 65 | Renders list of saved addresses | AC7 | ✅ |
| 66 | Selected address highlighted with Terracotta Gold border | AC7 | ✅ |
| 67 | Tapping address calls onSelect and closes sheet | AC7 | ✅ |
| 68 | "إضافة عنوان جديد" link calls onAddNew | AC7 | ✅ |
| 69 | Shows "مفيش عناوين محفوظة" for empty list | AC7 | ✅ |
| 70 | Default address has "الافتراضي" badge | AC7 | ✅ |
| 71 | Overlay tap closes the sheet | AC7 | ✅ |

### Frontend Component Tests — OrderConfirmationScreen

| # | Test | AC | Status |
|---|------|-----|--------|
| 72 | Shows "طلبك اتبعت! 🎉" animated confirmation | AC2 | ✅ |
| 73 | Displays order number (first 8 chars) | AC2 | ✅ |
| 74 | Shows ETA range from search params | AC2 | ✅ |
| 75 | First-order banner shows when firstOrder=true | AC4 | ✅ |
| 76 | "تتبع الطلب" navigates to order/[id] | AC2 | ✅ |
| 77 | "الرئيسية" navigates to home | AC2 | ✅ |

---

## E2E User Flow Tests — Comprehensive End-to-End Scenarios

### E2E-01: Happy Path — Complete Checkout Flow with COD (AC1, AC2, AC6, AC8, AC9)

```
Scenario: Customer completes full checkout with Cash on Delivery
  GIVEN the authenticated customer has items in cart:
    - "لبن كامل الدسم" (qty: 2, EGP 15.00) from "عم صابر — بقالة" (merchant m1)
    - "بانادول" (qty: 1, EGP 25.00) from "صيدلية النور" (merchant m2)
  AND the customer has a saved address "المنزل" (isDefault: true, neighborhoodId: n1)
  AND the customer has previous delivered orders (not first order)

  WHEN the customer taps "إتمام الطلب" from the cart screen
  THEN the checkout screen loads at Step 1 (Location)
  AND the step indicator shows 3 steps: الموقع (active), الدفع, التأكيد
  AND the default address "المنزل" is pre-selected on the mini-map

  WHEN the customer taps "صح ده مكانك؟"
  THEN the flow advances to Step 2 (Payment)
  AND three payment options are displayed
  AND "كاش عند الاستلام" is pre-selected

  WHEN the customer keeps COD selected and taps "التالي"
  THEN the flow advances to Step 3 (Confirm)
  AND items are grouped by merchant
  AND delivery fee shows "١٥.٠٠ ج.م"
  AND grand total = (2 × 15.00) + 25.00 + 15.00 = 70.00 ج.م
  AND failed delivery policy text is visible below total

  WHEN the customer taps "تأكيد الطلب"
  THEN a loading spinner appears on the button
  AND the button is disabled
  AND POST /api/v1/orders is called with correct payload
  AND the backend creates order with status 'pending'
  AND order_status_history is created (null → 'pending')
  AND the server recalculates prices from DB (ignoring client unitPrice)
  AND push notification is sent asynchronously

  THEN the customer sees the order confirmation screen
  AND "طلبك اتبعت! 🎉" animation plays
  AND ETA shows "٢٠–٣٥ دقيقة"
  AND order number is displayed
  AND the cart is cleared
```

### E2E-02: First-Order Coupon Auto-Apply (AC4, AC6)

```
Scenario: New customer gets free delivery on first order
  GIVEN the authenticated customer has ZERO previous orders (total_orders_count === 0)
  AND the customer has items in cart totaling EGP 55.00
  AND the customer has a saved address

  WHEN the customer navigates through checkout to Step 3
  THEN the first-order coupon banner is visible: "🎁 أول طلب — التوصيل مجاناً!"
  AND delivery fee shows "مجاناً 🎁"
  AND grand total = 55.00 + 0.00 = 55.00 ج.م (no delivery fee)

  WHEN the customer taps "تأكيد الطلب"
  THEN POST /api/v1/orders is called
  AND the backend verifies first-order eligibility server-side (INSIDE transaction)
  AND the order is created with delivery_fee = 0
  AND firstOrderCouponApplied: true in response

  THEN the confirmation screen shows first-order celebration banner
  AND "🎁 مبروك على أول طلب! التوصيل مجاناً" is visible
```

### E2E-03: Address Change During Checkout (AC7)

```
Scenario: Customer changes delivery address in Step 1
  GIVEN the customer has multiple saved addresses:
    - "المنزل" (default, neighborhood n1)
    - "الشغل" (neighborhood n1)
  AND items in cart are from neighborhood n1

  WHEN the customer reaches Step 1 of checkout
  THEN "المنزل" is pre-selected (default address)

  WHEN the customer taps "تغيير العنوان"
  THEN the AddressSelectionSheet bottom sheet opens
  AND both addresses are listed with radio indicators
  AND "المنزل" is highlighted as selected
  AND "الافتراضي" badge is visible on "المنزل"

  WHEN the customer taps "الشغل"
  THEN the sheet closes
  AND the mini-map updates to show "الشغل" coordinates
  AND the address card shows "الشغل" label
  AND the neighborhoodId updates for the order payload

  WHEN the customer proceeds through checkout and submits
  THEN the order is created with deliveryAddressId = "الشغل".id
```

### E2E-04: Payment Method Selection — Digital Payment (AC8)

```
Scenario: Customer selects Vodafone Cash payment
  GIVEN the customer has items in cart and a confirmed address

  WHEN the customer reaches Step 2 (Payment)
  THEN "كاش عند الاستلام" is pre-selected with Terracotta Gold border
  AND all three payment cards have min 48dp touch targets

  WHEN the customer taps "فودافون كاش"
  THEN "فودافون كاش" gets Terracotta Gold border highlight
  AND "كاش عند الاستلام" loses its highlight
  AND the radio indicator updates accordingly

  WHEN the customer proceeds and submits the order
  THEN the order is created with payment_method = 'vodafone_cash'
  AND order status is 'pending' (actual payment processing deferred to Story 4.3)
```

### E2E-05: Network Error and Retry (AC10)

```
Scenario: Order submission fails and customer retries
  GIVEN the customer has completed Steps 1 and 2
  AND the customer is on Step 3

  WHEN the customer taps "تأكيد الطلب"
  AND the network request fails with a 500 error

  THEN the button spinner stops
  AND the error is captured to Sentry with full context (cart items, address, payment)
  AND an inline error banner shows: "فشل إرسال الطلب — جرّب تاني"
  AND the customer's selections are preserved (address, payment method)
  AND the step remains at Step 3

  WHEN the customer taps "تأكيد الطلب" again
  THEN the error banner is cleared (resetError called)
  AND the order submission retries
  AND on success, the confirmation screen shows
```

### E2E-06: Empty Cart Guard (AC11)

```
Scenario: Customer navigates to checkout with empty cart
  GIVEN the customer has no items in cart

  WHEN the customer navigates to /(home)/checkout
  THEN the checkout screen triggers the empty cart guard
  AND the customer is redirected back (router.back())
  AND checkout does not render
```

### E2E-07: No Saved Addresses (AC7)

```
Scenario: Customer with no saved addresses reaches checkout
  GIVEN the customer has items in cart
  AND the customer has no saved delivery addresses

  WHEN the customer reaches Step 1
  THEN "مفيش عنوان محفوظ" message is displayed
  AND "إضافة عنوان جديد" button is visible

  WHEN the customer taps "إضافة عنوان جديد"
  THEN navigation goes to /(home)/gps-picker
```

### E2E-08: Cart Validation Before Checkout (AC11)

```
Scenario: Items become unavailable between cart and checkout
  GIVEN the customer has items in cart that were available
  AND one product becomes unavailable before checkout starts

  WHEN the customer taps "إتمام الطلب" from cart screen
  THEN useCartValidation runs (already called in cart.tsx)
  AND the unavailable items are highlighted
  AND the customer is kept on the cart screen
  AND checkout does not proceed
```

### E2E-09: Order Summary Accuracy — Multi-Merchant (AC9)

```
Scenario: Order summary correctly groups items by merchant
  GIVEN the customer has items from 3 merchants:
    - "عم صابر — بقالة": لبن (15 EGP × 2), جبنة (20 EGP × 1)
    - "صيدلية النور": بانادول (25 EGP × 1)
    - "ماركت الأمل": عصير (10 EGP × 3)

  WHEN the customer reaches Step 3
  THEN items are grouped under 3 merchant sections
  AND each section shows merchant name and items with qty × unit price
  AND merchant subtotals are shown (30 + 20 = 50, 25, 30)
  AND unified delivery fee is one line (15 EGP)
  AND grand total = 50 + 25 + 30 + 15 = 120 ج.م in titleLarge bold
  AND "تأكيد الطلب" is full-width Terracotta Gold button
```

### E2E-10: Double-Submit Prevention (AC12)

```
Scenario: Customer taps confirm button rapidly during submission
  GIVEN the customer is on Step 3 with valid order data

  WHEN the customer taps "تأكيد الطلب"
  THEN the button shows a loading spinner
  AND the button is disabled (disabled={isPending})

  WHEN the customer taps the button again during loading
  THEN no second API call is made
  AND only one order is created in the database
```

### E2E-11: Server-Side Price Validation (AC2)

```
Scenario: Client sends manipulated prices, server recalculates
  GIVEN a product has price = 15.00 EGP in the database
  AND the client sends unitPrice = 1.00 EGP in the CreateOrderRequest

  WHEN the order is created via POST /api/v1/orders
  THEN the backend fetches actual product price from DB
  AND order_item.unit_price = 15.00 (DB price, NOT client price)
  AND total_amount is calculated using DB prices
  AND the response totalAmount reflects correct server-side calculation
```

### E2E-12: Merchant-Product Mismatch Validation (AC2)

```
Scenario: Client sends mismatched merchantId for a product
  GIVEN product P1 belongs to merchant M1
  AND the client sends { productId: P1, merchantId: M2 } in the request

  WHEN POST /api/v1/orders is called
  THEN the backend returns 400 Bad Request
  AND error code is 'MERCHANT_PRODUCT_MISMATCH'
  AND the order is NOT created
```

### E2E-13: DTO Validation — Integer Quantity (AC2)

```
Scenario: Client sends decimal quantity
  GIVEN a valid order payload
  AND quantity is set to 1.5 (decimal)

  WHEN POST /api/v1/orders is called
  THEN class-validator rejects with 400 Bad Request
  AND validation error mentions quantity must be an integer
```

### E2E-14: DTO Validation — Payment Method Enum (AC8)

```
Scenario: Client sends invalid payment method
  GIVEN a valid order payload
  AND paymentMethod is set to 'bitcoin'

  WHEN POST /api/v1/orders is called
  THEN class-validator rejects with 400 Bad Request
  AND validation error mentions paymentMethod must be one of the valid values
```

### E2E-15: Push Notification on Order Confirmation (AC3)

```
Scenario: Push notification sent after successful order
  GIVEN a customer with a valid FCM token
  AND the customer creates a new order

  WHEN the order is created successfully
  THEN sendOrderConfirmation is called asynchronously
  AND notification title is "تم تأكيد طلبك"
  AND notification body includes ETA range "٢٠–٣٥ دقيقة"
  AND the API response is NOT blocked by notification sending
  AND if notification fails, the failure is logged but order response still succeeds
```

### E2E-16: Failed Delivery Policy Display (AC5)

```
Scenario: Policy text visible on confirmation step
  GIVEN the customer reaches Step 3

  THEN the text "لو الأوردر مش اتسلّم — مش هتتحاسب وهنرجعلك فلوسك" is visible
  AND the text uses bodyMedium/textSecondary styling (not dominant)
```

---

## Coverage Summary

| Area | Tests | Coverage |
|------|-------|----------|
| Backend Service (createOrder) | 15 | AC2, AC3, AC4 |
| Backend Endpoint (first-order-eligible) | 3 | AC4 |
| Backend E2E (POST /orders) | 10 | AC2, AC4, AC8 |
| Frontend Hook (useCreateOrder) | 6 | AC2, AC10 |
| Frontend Hook (useFirstOrderEligibility) | 4 | AC4 |
| Frontend Component (CheckoutScreen) | 26 | AC1–AC12 |
| Frontend Component (AddressSelectionSheet) | 7 | AC7 |
| Frontend Component (OrderConfirmationScreen) | 6 | AC2, AC4 |
| **Total** | **77** | **AC1–AC12 (100%)** |

## Acceptance Criteria Coverage

| AC | Description | Tests |
|----|-------------|-------|
| AC1 | 3-Step Checkout Structure | #39-45, E2E-01 |
| AC2 | Order Submission & Confirmation | #1, 4-11, 19-28, 29-31, 57, 72-77, E2E-01, E2E-11, E2E-12 |
| AC3 | Push Notification | E2E-15 |
| AC4 | First-Order Coupon | #2-3, 12-16, 24-25, 35-38, 53-54, 75, E2E-02 |
| AC5 | Failed Delivery Policy | #56, E2E-16 |
| AC6 | Delivery Fee Display | #52, E2E-01, E2E-02 |
| AC7 | Address Selection & Change | #40, 42-43, 65-71, E2E-03, E2E-07 |
| AC8 | Payment Method Selection | #27, 46-50, E2E-04, E2E-14 |
| AC9 | Order Summary Accuracy | #51, 55, E2E-09 |
| AC10 | Network Error Handling | #32-33, 60-61, E2E-05 |
| AC11 | Cart Validation Before Checkout | #62, E2E-06, E2E-08 |
| AC12 | Button Disabled States | #45, 58-59, E2E-10 |

## Next Steps

- Run tests in CI pipeline
- Add visual regression tests for RTL layout once design system is stable
- Integration test for Sentry error reporting in E2E environment
