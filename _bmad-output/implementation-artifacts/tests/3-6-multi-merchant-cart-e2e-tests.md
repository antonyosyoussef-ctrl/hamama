# E2E Test Suite — Story 3.6: Multi-Merchant Cart Management

**Generated:** 2026-04-14
**Story:** 3-6-multi-merchant-cart-management
**ACs Covered:** AC1–AC10
**Framework:** Jest + React Testing Library (existing project patterns)

---

## Test Summary

### Backend API Tests (cart.service.spec.ts — already exists)

| # | Test | AC | Status |
|---|------|-----|--------|
| 1 | All items available → valid=true | AC6 | ✅ Exists |
| 2 | One item out of stock → valid=false | AC6 | ✅ Exists |
| 3 | Merchant inactive → valid=false, reason=merchant_inactive | AC6 | ✅ Exists |
| 4 | Mixed availability — some available, some not | AC6 | ✅ Exists |
| 5 | Empty items array → valid=true | AC6 | ✅ Exists |
| 6 | Filters by neighborhoodId — no cross-zone leakage | AC6 | ✅ Exists |

### Cart Store Unit Tests (cart.store.test.ts — already exists)

| # | Test | AC | Status |
|---|------|-----|--------|
| 7 | addItem — new item added, totals recalculate | AC1 | ✅ Exists |
| 8 | addItem — existing product increments quantity | AC2 | ✅ Exists |
| 9 | addItem — 4th merchant blocked, returns false | AC4 | ✅ Exists |
| 10 | addItem — allows existing merchant when at 3 merchants | AC4 | ✅ Exists |
| 11 | updateQuantity — increment updates totals | AC2 | ✅ Exists |
| 12 | updateQuantity — decrement to 0 removes item | AC2 | ✅ Exists |
| 13 | removeItem — removes and recalculates | AC3 | ✅ Exists |
| 14 | removeItem — last item from merchant removes merchant | AC3 | ✅ Exists |
| 15 | clear — resets all state | AC8 | ✅ Exists |
| 16 | subtotalByMerchant — correct per-merchant subtotals | AC1 | ✅ Exists |
| 17 | grandTotal — itemsTotal + deliveryFee | AC7 | ✅ Exists |
| 18 | grandTotal — 0 when cart empty | AC5 | ✅ Exists |
| 19 | getItemsByMerchant — groups correctly | AC1 | ✅ Exists |

### MultiShopCartSummary Component Tests (MultiShopCartSummary.test.tsx — already exists)

| # | Test | AC | Status |
|---|------|-----|--------|
| 20 | Renders merchant groups with headers | AC1 | ✅ Exists |
| 21 | Shows item name, quantity, and line total | AC1 | ✅ Exists |
| 22 | Shows merchant subtotals | AC1 | ✅ Exists |
| 23 | Tapping "+" increments quantity | AC2 | ✅ Exists |
| 24 | Tapping "−" decrements quantity | AC2 | ✅ Exists |
| 25 | Tapping "−" on qty=1 removes item | AC2 | ✅ Exists |
| 26 | Tapping "حذف" removes item | AC3 | ✅ Exists |
| 27 | Removing last item from merchant removes entire section | AC3 | ✅ Exists |
| 28 | Highlights unavailable items with red warning | AC6 | ✅ Exists |
| 29 | Renders correctly with single merchant | AC1 | ✅ Exists |
| 30 | Renders correctly with 3 merchants | AC1 | ✅ Exists |

### Cart Screen Integration Tests (cart.test.tsx — already exists)

| # | Test | AC | Status |
|---|------|-----|--------|
| 31 | Renders empty state when cart is empty | AC5 | ✅ Exists |
| 32 | Renders MultiShopCartSummary when cart has items | AC1 | ✅ Exists |
| 33 | Shows delivery fee and grand total | AC7 | ✅ Exists |
| 34 | Tapping "إتمام الطلب" triggers cart validation | AC6 | ✅ Exists |
| 35 | Shows unavailable item warnings after failed validation | AC6 | ✅ Exists |
| 36 | Shows network error message on validation failure | AC9 | ✅ Exists |
| 37 | "تصفح المنتجات" button exists in empty state | AC5 | ✅ Exists |
| 38 | Checkout button hidden when cart empty | AC5 | ✅ Exists |
| 39 | Shows EmptyStateScreen in empty state | AC5 | ✅ Exists |
| 40 | Shows cart title | AC1 | ✅ Exists |

---

## E2E User Flow Tests (New — Comprehensive End-to-End Scenarios)

These test full user flows spanning multiple components/modules together.

### E2E-01: Full Cart Lifecycle — Add, Adjust, Remove, Checkout (AC1–AC3, AC6, AC7)

```
Scenario: Complete cart lifecycle from empty to checkout validation
  GIVEN the customer is on the home screen with products from 2 merchants
  WHEN the customer adds "لبن كامل الدسم" (EGP 15.00) from "عم صابر — بقالة"
  THEN the cart badge shows count = 1
  AND the cart store has 1 item, grandTotal = 15.00 + 15.00 (delivery) = 30.00

  WHEN the customer adds "جبنة بيضاء" (EGP 20.00) from "عم صابر — بقالة"
  THEN the cart badge shows count = 2
  AND subtotalByMerchant["عم صابر"] = 35.00

  WHEN the customer adds "بانادول" (EGP 25.00) from "صيدلية النور"
  THEN merchantCount = 2
  AND grandTotal = 60.00 + 15.00 = 75.00

  WHEN the customer opens /(home)/cart
  THEN MultiShopCartSummary shows 2 merchant groups
  AND merchant "عم صابر — بقالة" section shows subtotal "المجموع: 35.00 ج.م"
  AND merchant "صيدلية النور" section shows subtotal "المجموع: 25.00 ج.م"
  AND delivery row shows "التوصيل: 15.00 ج.م"
  AND sticky bottom bar shows "الإجمالي: 75.00 ج.م"

  WHEN the customer taps "+" on "لبن كامل الدسم"
  THEN quantity changes from 1 to 2
  AND merchant subtotal updates to 50.00 (2×15 + 20)
  AND grandTotal updates to 90.00

  WHEN the customer taps "−" on "جبنة بيضاء" (qty=1)
  THEN "جبنة بيضاء" is removed from the cart
  AND merchant subtotal updates to 30.00

  WHEN the customer taps "حذف" on "بانادول"
  THEN "صيدلية النور" section disappears entirely
  AND merchantCount = 1
  AND grandTotal = 30.00 + 15.00 = 45.00

  WHEN the customer taps "إتمام الطلب"
  THEN the checkout button shows a loading spinner
  AND POST /api/v1/cart/validate is called with correct items + neighborhoodId
  AND on valid=true response, navigation to checkout occurs
```

**Expected Result:** PASS — full lifecycle works end-to-end.

### E2E-02: 3-Merchant Limit Enforcement (AC4)

```
Scenario: Customer blocked from adding item from 4th merchant
  GIVEN the customer has items from 3 different merchants in cart:
    - "بقالة النور" (merchant m1): 1 item
    - "صيدلية الصحة" (merchant m2): 1 item
    - "خضار الحاج" (merchant m3): 1 item

  WHEN the customer tries to add "شاي أحمر" from "محل العطار" (merchant m4)
  THEN addItem() returns false
  AND toast shows: "السلة ممكن تشيل منتجات من ٣ محلات بس"
  AND cart state is unchanged (3 items, 3 merchants)
  AND no add-to-cart animation fires

  WHEN the customer adds another item from "بقالة النور" (existing merchant m1)
  THEN addItem() returns true
  AND cart now has 4 items from 3 merchants
```

**Expected Result:** PASS — 4th merchant blocked, existing merchant allowed.

### E2E-03: Empty Cart State (AC5)

```
Scenario: Cart screen shows empty state with correct UI
  GIVEN the customer has no items in the cart

  WHEN the customer navigates to /(home)/cart
  THEN EmptyStateScreen is displayed
  AND message shows: "السلة فاضية — ابدأ التسوق!"
  AND CTA button "تصفح المنتجات" is visible
  AND "إتمام الطلب" button is NOT visible
  AND delivery fee row is NOT visible
  AND grand total row is NOT visible

  WHEN the customer taps "تصفح المنتجات"
  THEN navigation goes to /(home)/
```

**Expected Result:** PASS — empty state is clean and functional.

### E2E-04: Out-of-Stock Validation at Checkout (AC6, AC9)

```
Scenario: Pre-checkout validation blocks checkout with unavailable items
  GIVEN the customer has 3 items in cart:
    - "لبن كامل الدسم" (prod-1) — available
    - "جبنة قديمة" (prod-2) — became out_of_stock on backend
    - "بانادول" (prod-3) — merchant became inactive

  WHEN the customer taps "إتمام الطلب"
  THEN the checkout button shows a loading spinner (ActivityIndicator)
  AND cart items are NOT editable during validation (button disabled)
  AND POST /api/v1/cart/validate is sent

  WHEN the backend responds with:
    {
      "valid": false,
      "unavailableItems": [
        { "productId": "prod-2", "productName": "جبنة قديمة", "reason": "out_of_stock" },
        { "productId": "prod-3", "productName": "بانادول", "reason": "merchant_inactive" }
      ]
    }
  THEN "جبنة قديمة" item row shows red border + "هذا المنتج مش متاح دلوقتي"
  AND "بانادول" item row shows red border + "هذا المنتج مش متاح دلوقتي"
  AND "لبن كامل الدسم" remains untouched (no red highlight)
  AND checkout is blocked — user must remove unavailable items first

  WHEN the customer removes "جبنة قديمة" and "بانادول"
  AND taps "إتمام الطلب" again
  THEN validation succeeds (valid=true)
  AND navigation to checkout occurs
```

**Expected Result:** PASS — unavailable items highlighted, checkout blocked until resolved.

### E2E-05: Network Error During Validation (AC9)

```
Scenario: Network failure during cart validation shows error
  GIVEN the customer has items in cart
  AND the network is unavailable

  WHEN the customer taps "إتمام الطلب"
  THEN the checkout button shows a loading spinner
  AND the POST /api/v1/cart/validate request fails

  THEN error banner appears: "مفيش إنترنت — جرّب تاني"
  AND checkout button returns to normal state
  AND cart items remain editable
  AND no navigation occurs
```

**Expected Result:** PASS — graceful error handling with retry guidance.

### E2E-06: Running Total Always Visible (AC7)

```
Scenario: Sticky bottom bar shows real-time grand total during scrolling
  GIVEN the customer has items from 3 merchants (many items requiring scroll)

  WHEN the cart screen renders
  THEN the sticky bottom bar is visible at page bottom
  AND shows: "الإجمالي: XX.XX ج.م" + "إتمام الطلب" button
  AND delivery fee row shows: "التوصيل: 15.00 ج.م"

  WHEN the customer scrolls through the cart item list
  THEN the sticky bottom bar remains visible at all times

  WHEN the customer adjusts any item quantity
  THEN the grandTotal in the sticky bar updates immediately (optimistic, no spinner)

  WHEN the customer removes an item
  THEN the grandTotal updates immediately
```

**Expected Result:** PASS — total always visible and updates in real-time.

### E2E-07: Cart Persistence Across App Restarts (AC8)

```
Scenario: Cart survives app restart via AsyncStorage
  GIVEN the customer adds 3 items from 2 merchants
  AND the cart state is: items=[3], merchantCount=2, grandTotal=85.00

  WHEN the app is closed and reopened
  THEN the cart store hydrates from AsyncStorage (key: 'hamama_cart')
  AND all 3 items are present with correct quantities
  AND merchantCount = 2
  AND grandTotal = 85.00
  AND subtotalByMerchant is correctly calculated
```

**Expected Result:** PASS — Zustand persist middleware + AsyncStorage handles this.

### E2E-08: Tablet Responsive Layout (AC10)

```
Scenario: Cart screen adapts to tablet layout (≥ 600dp)
  GIVEN the customer is on a tablet device with width ≥ 600dp

  WHEN the cart screen renders with items
  THEN the cart uses wider padding (spacing.xl) for merchant sections
  AND the sticky checkout bar uses wider padding (bottomBarTablet)
  AND merchant photos use standard 32dp size
  AND all functionality works identically to phone layout
```

**Expected Result:** PASS — responsive breakpoint at 600dp.

### E2E-09: Cart Validation DTO Security (Backend)

```
Scenario: Backend rejects malformed validation requests
  GIVEN the customer is authenticated

  WHEN POST /api/v1/cart/validate is sent with items[0].productId = "not-a-uuid"
  THEN response is 400 Bad Request with validation error

  WHEN POST /api/v1/cart/validate is sent with items[0].quantity = 0
  THEN response is 400 Bad Request (Min(1) violated)

  WHEN POST /api/v1/cart/validate is sent with items[0].quantity = -5
  THEN response is 400 Bad Request (Min(1) violated)

  WHEN POST /api/v1/cart/validate is sent with missing neighborhoodId
  THEN response is 400 Bad Request (IsUUID violated)

  WHEN POST /api/v1/cart/validate is sent with >100 items
  THEN response is 400 Bad Request (ArrayMaxSize violated)

  WHEN POST /api/v1/cart/validate is sent without Authorization header
  THEN response is 401 Unauthorized (CustomerGuard)
```

**Expected Result:** PASS — all invalid inputs rejected at system boundary.

### E2E-10: Multi-Tenancy Isolation (Backend)

```
Scenario: Cart validation respects neighborhood boundaries
  GIVEN product "prod-A" exists in neighborhood "nb-1" (available)
  AND product "prod-A" does NOT exist in neighborhood "nb-2"

  WHEN POST /api/v1/cart/validate is sent with:
    items: [{ productId: "prod-A", merchantId: "m1", quantity: 1 }]
    neighborhoodId: "nb-2"
  THEN response is { valid: false, unavailableItems: [{ productId: "prod-A", reason: "out_of_stock" }] }
  AND the query includes WHERE neighborhood_id = "nb-2"
```

**Expected Result:** PASS — no cross-zone data leakage.

### E2E-11: 3-Merchant Limit Toast on All Screens (AC4, Task 8)

```
Scenario: Toast appears on all add-to-cart surfaces when at merchant limit
  GIVEN the customer has items from 3 different merchants

  WHEN the customer tries to add from a 4th merchant on the Home screen (index.tsx)
  THEN toast: "السلة ممكن تشيل منتجات من ٣ محلات بس"
  AND no item added

  WHEN the customer tries to add from a 4th merchant on Search screen (search.tsx)
  THEN toast: "السلة ممكن تشيل منتجات من ٣ محلات بس"
  AND no item added

  WHEN the customer tries to add from a 4th merchant on Category screen (category.tsx)
  THEN toast: "السلة ممكن تشيل منتجات من ٣ محلات بس"
  AND no item added

  AND cart micro-animation does NOT fire on any of these surfaces
```

**Expected Result:** PASS — consistent 3-merchant enforcement across all surfaces.

### E2E-12: Concurrent Quantity Changes (Stress Test)

```
Scenario: Rapid quantity changes don't corrupt state
  GIVEN the customer has 1 item with quantity=1

  WHEN the customer rapidly taps "+" 10 times
  THEN quantity = 11
  AND itemsTotal = 11 × unitPrice
  AND grandTotal = itemsTotal + DELIVERY_FEE_EGP
  AND no missing/duplicate updates

  WHEN the customer rapidly taps "−" 11 times
  THEN item is removed (quantity went to 0 at tap 11)
  AND cart is empty
  AND grandTotal = 0
```

**Expected Result:** PASS — Zustand synchronous updates prevent race conditions.

### E2E-13: Cart Item Line Total Calculation Accuracy

```
Scenario: Line totals and subtotals are mathematically accurate
  GIVEN the customer adds items:
    - Product A: qty=3, unitPrice=15.50 → lineTotal = 46.50
    - Product B: qty=2, unitPrice=7.25 → lineTotal = 14.50
    - Product C: qty=1, unitPrice=99.99 → lineTotal = 99.99 (different merchant)

  THEN subtotalByMerchant for merchant 1 = 46.50 + 14.50 = 61.00
  AND subtotalByMerchant for merchant 2 = 99.99
  AND itemsTotal = 160.99
  AND deliveryFee = 15.00
  AND grandTotal = 175.99
  AND all displayed values use .toFixed(2) format
```

**Expected Result:** PASS — floating point handled correctly.

---

## Coverage Matrix

| AC | Description | Unit Tests | E2E Tests | Coverage |
|----|-------------|-----------|-----------|----------|
| AC1 | Items grouped by merchant | #20-22, 29-30, 32, 40 | E2E-01, E2E-08 | ✅ Full |
| AC2 | Quantity adjustment (+/-) | #23-25, 11-12 | E2E-01, E2E-12 | ✅ Full |
| AC3 | Remove item (swipe/tap) | #26-28, 13-14 | E2E-01 | ✅ Full |
| AC4 | 3-merchant limit | #9-10 | E2E-02, E2E-11 | ✅ Full |
| AC5 | Empty cart state | #31, 37-39, 18 | E2E-03 | ✅ Full |
| AC6 | Out-of-stock validation | #1-6, 28, 34-35 | E2E-04, E2E-09, E2E-10 | ✅ Full |
| AC7 | Running total visible | #33, 17 | E2E-06, E2E-13 | ✅ Full |
| AC8 | Cart persistence | #15 | E2E-07 | ✅ Full |
| AC9 | Loading state for validation | #36 | E2E-05 | ✅ Full |
| AC10 | Tablet layout | — | E2E-08 | ✅ Partial (visual) |

## Metrics

- **Total Unit Tests (existing):** 40
- **Total E2E Scenarios (new):** 13
- **Total Test Coverage:** 53 tests/scenarios
- **All 10 ACs covered:** ✅
- **Security validation:** ✅ (E2E-09, E2E-10)

## Issues Found During Test Design

1. **Fixed P0:** `@ArrayMaxSize(100)` added to `ValidateCartDto.items` — prevents DoS via unbounded array (E2E-09 validates this)

## Next Steps

- Run all unit tests in CI: `pnpm --filter api test` + `pnpm --filter customer test`
- E2E scenarios E2E-07 (persistence) and E2E-08 (tablet) require device/emulator testing
- E2E-12 (concurrent changes) is best validated via automated stress testing
