# E2E Test Suite — Story 3.7: One-Tap Reorder from Order History

**Generated:** 2026-04-14
**Story:** 3-7-one-tap-reorder-from-order-history
**ACs Covered:** AC1–AC8
**Framework:** Jest + React Testing Library (existing project patterns)

---

## Test Summary

### Backend API Tests (orders.service.spec.ts — already exists)

| # | Test | AC | Status |
|---|------|-----|--------|
| 1 | All items available → returns all in `addedItems`, empty `excludedItems` | AC2 | ✅ Exists |
| 2 | One item out of stock → excluded with reason `out_of_stock` | AC3 | ✅ Exists |
| 3 | Merchant inactive, alternative found → item in `addedItems` + `substitutedMerchants` entry | AC4 | ✅ Exists |
| 4 | Merchant inactive, no alternative → excluded with reason `merchant_inactive` | AC4 | ✅ Exists |
| 5 | Product deleted → excluded with reason `product_deleted` | AC3 | ✅ Exists |
| 6 | All items unavailable → returns empty `addedItems` | AC3 | ✅ Exists |
| 7 | Order not found or not owned by customer → throws `NotFoundException` | AC2 | ✅ Exists |
| 8 | Order not in 'delivered' status → throws `BadRequestException` | AC2 | ✅ Exists |
| 9 | Neighborhood filtering — no cross-zone product access | AC4 | ✅ Exists |
| 10 | Customer has delivered orders → returns latest with items | AC8 | ✅ Exists |
| 11 | Customer has no delivered orders → returns null | AC8 | ✅ Exists |
| 12 | Only returns 'delivered' status orders (not pending/cancelled) | AC8 | ✅ Exists |

### useReorder Hook Unit Tests (useReorder.test.ts — already exists)

| # | Test | AC | Status |
|---|------|-----|--------|
| 13 | Success path: items added to cart, correct addedCount | AC2 | ✅ Exists |
| 14 | Error path: mutation.error is set, isReordering becomes false | AC7 | ✅ Exists |
| 15 | 3-merchant limit: items from 4th merchant counted in merchantLimitExcluded | AC5 | ✅ Exists |
| 16 | All items unavailable: allUnavailable = true | AC3 | ✅ Exists |
| 17 | allUnavailable false when merchant limit blocks all items (not backend exclusion) | AC5 | ✅ Exists |

### Reorder Screen Component Tests (reorder.test.tsx — already exists)

| # | Test | AC | Status |
|---|------|-----|--------|
| 18 | Renders order items when last order exists | AC8 | ✅ Exists |
| 19 | Shows order date in Arabic format | AC8 | ✅ Exists |
| 20 | Shows total amount | AC8 | ✅ Exists |
| 21 | Shows empty state when no previous order | AC8 | ✅ Exists |
| 22 | "تصفح المنتجات" navigates to home | AC8 | ✅ Exists |
| 23 | Tapping "اطلب تاني" triggers reorder mutation | AC8 | ✅ Exists |
| 24 | Shows loading spinner during reorder | AC8 | ✅ Exists |
| 25 | Shows error toast on network failure | AC7 | ✅ Exists |

### Home Screen Integration Tests (index.test.tsx — relevant existing)

| # | Test | AC | Status |
|---|------|-----|--------|
| 26 | Reorder button shows spinner during reorder | AC1 | ✅ Exists |
| 27 | Navigates to cart on successful reorder | AC2 | ✅ Exists |
| 28 | ReorderCard hidden when no delivered orders | AC1 | ✅ Exists |

---

## E2E User Flow Tests (New — Comprehensive End-to-End Scenarios)

These test full user flows spanning multiple components/modules together.

### E2E-01: Happy Path — One-Tap Reorder with All Items Available (AC1, AC2)

```
Scenario: Customer reorders last order, all items available and merchant active
  GIVEN the authenticated customer has a previous delivered order with:
    - "لبن كامل الدسم" (EGP 15.00) from "عم صابر — بقالة" (merchant m1)
    - "جبنة بيضاء" (EGP 20.00) from "عم صابر — بقالة" (merchant m1)
    - "بانادول" (EGP 25.00) from "صيدلية النور" (merchant m2)
  AND all products are available (is_available = true)
  AND all merchants are active (is_active = true)
  AND the customer's cart is empty

  WHEN the customer views the Home screen
  THEN the `ReorderCard` component is visible below the category chips
  AND it displays "إعادة الطلب" title
  AND it shows "3 منتج — 60.00 ج.م"
  AND "اطلب تاني" CTA button is present with minHeight ≥ 48dp

  WHEN the customer taps "اطلب تاني"
  THEN the CTA button shows an ActivityIndicator spinner (not full-page spinner — UX-DR21)
  AND the button is disabled (touch ignored during loading)
  AND POST /api/v1/orders/:orderId/reorder is called with Authorization header

  WHEN the backend responds with:
    {
      "data": {
        "addedItems": [
          { "productId": "p1", "productName": "لبن كامل الدسم", "merchantId": "m1", "merchantName": "عم صابر — بقالة", "quantity": 1, "unitPrice": 15.00 },
          { "productId": "p2", "productName": "جبنة بيضاء", "merchantId": "m1", "merchantName": "عم صابر — بقالة", "quantity": 1, "unitPrice": 20.00 },
          { "productId": "p3", "productName": "بانادول", "merchantId": "m2", "merchantName": "صيدلية النور", "quantity": 1, "unitPrice": 25.00 }
        ],
        "excludedItems": [],
        "substitutedMerchants": []
      }
    }
  THEN useCartStore.addItem() is called 3 times (once per item)
  AND cart state has 3 items, 2 merchants
  AND toast shows: "تم إضافة 3 منتج للسلة"
  AND customer is navigated to /(home)/cart
  AND the spinner stops (isReordering = false)
```

**Expected Result:** PASS — all items added to cart, navigation to cart, success toast.

### E2E-02: Partial Availability — Some Items Out of Stock (AC2, AC3)

```
Scenario: Customer reorders but one item is out of stock
  GIVEN the customer's last delivered order has 3 items:
    - "لبن كامل الدسم" (p1) — is_available = true
    - "جبنة قديمة" (p2) — is_available = false (out of stock)
    - "بانادول" (p3) — is_available = true
  AND merchants m1, m2 are both active
  AND customer's cart is empty

  WHEN the customer taps "اطلب تاني" on the Home screen ReorderCard

  THEN backend returns:
    {
      "data": {
        "addedItems": [
          { "productId": "p1", ... "quantity": 1, "unitPrice": 15.00 },
          { "productId": "p3", ... "quantity": 1, "unitPrice": 25.00 }
        ],
        "excludedItems": [
          { "productId": "p2", "productName": "جبنة قديمة", "reason": "out_of_stock" }
        ],
        "substitutedMerchants": []
      }
    }
  AND useCartStore.addItem() is called 2 times
  AND toast shows: "تم إضافة 2 منتج للسلة"
  AND toast shows: "1 منتج مش متاح دلوقتي وماتضافوش"
  AND customer is navigated to /(home)/cart
```

**Expected Result:** PASS — available items added, excluded items notified, navigation occurs.

### E2E-03: All Items Unavailable — Customer Stays on Home (AC3)

```
Scenario: All items from previous order are now unavailable
  GIVEN the customer's last delivered order has 2 items:
    - "منتج أ" (p1) — is_available = false
    - "منتج ب" (p2) — product deleted (null)
  AND customer is on the Home screen

  WHEN the customer taps "اطلب تاني"

  THEN backend returns:
    {
      "data": {
        "addedItems": [],
        "excludedItems": [
          { "productId": "p1", "productName": "منتج أ", "reason": "out_of_stock" },
          { "productId": "p2", "productName": "منتج ب", "reason": "product_deleted" }
        ],
        "substitutedMerchants": []
      }
    }
  AND useCartStore.addItem() is NOT called
  AND toast shows: "كل المنتجات من الطلب السابق مش متاحة دلوقتي"
  AND customer stays on the Home screen (NO navigation to cart)
  AND the spinner stops
```

**Expected Result:** PASS — no items added, informative toast, no navigation.

### E2E-04: Inactive Merchant Auto-Substitution (AC4)

```
Scenario: Original merchant inactive, alternative found in same neighborhood
  GIVEN the customer's last delivered order has:
    - "لبن كامل الدسم" (p1) from "عم صابر — بقالة" (m1) — m1 is_active = false
  AND another merchant "بقالة الخير" (m3) in the same neighborhood carries "لبن كامل الدسم" with is_available = true and is_active = true
  AND customer's cart is empty

  WHEN the customer taps "اطلب تاني"

  THEN backend finds alternative merchant for "لبن كامل الدسم":
    - Matches product by name AND category in same neighborhood
    - Selects "بقالة الخير" (m3) as replacement
  AND backend returns:
    {
      "data": {
        "addedItems": [
          { "productId": "p1-alt", "productName": "لبن كامل الدسم", "merchantId": "m3", "merchantName": "بقالة الخير", "quantity": 1, "unitPrice": 14.50 }
        ],
        "excludedItems": [],
        "substitutedMerchants": [
          { "productId": "p1", "originalMerchantId": "m1", "originalMerchantName": "عم صابر — بقالة", "newMerchantId": "m3", "newMerchantName": "بقالة الخير" }
        ]
      }
    }
  AND cart shows "لبن كامل الدسم" from "بقالة الخير" (substituted merchant)
  AND toast shows: "تم إضافة 1 منتج للسلة"
  AND customer is navigated to /(home)/cart
```

**Expected Result:** PASS — merchant auto-substituted transparently, item added from new merchant.

### E2E-05: Inactive Merchant, No Alternative Available (AC4)

```
Scenario: Original merchant inactive, no alternative merchant carries the product
  GIVEN the customer's last delivered order has:
    - "منتج نادر" (p1) from "محل متخصص" (m1) — m1 is_active = false
  AND no other merchant in the same neighborhood carries "منتج نادر"
  AND customer's cart is empty

  WHEN the customer taps "اطلب تاني"

  THEN backend returns:
    {
      "data": {
        "addedItems": [],
        "excludedItems": [
          { "productId": "p1", "productName": "منتج نادر", "reason": "merchant_inactive" }
        ],
        "substitutedMerchants": []
      }
    }
  AND toast shows: "كل المنتجات من الطلب السابق مش متاحة دلوقتي"
  AND customer stays on Home screen
```

**Expected Result:** PASS — item excluded with merchant_inactive reason.

### E2E-06: 3-Merchant Limit During Reorder (AC5)

```
Scenario: Reorder items span 4 merchants, 4th merchant items blocked on client
  GIVEN the customer's last delivered order has items from 4 merchants:
    - "لبن" from m1 — available
    - "خبز" from m2 — available
    - "جبنة" from m3 — available
    - "شاي" from m4 — available
  AND customer's cart is empty

  WHEN the customer taps "اطلب تاني"

  THEN backend returns all 4 items in addedItems (backend doesn't enforce merchant limit)
  AND useCartStore.addItem() is called 4 times:
    - "لبن" from m1 → addItem returns true ✓
    - "خبز" from m2 → addItem returns true ✓
    - "جبنة" from m3 → addItem returns true ✓
    - "شاي" from m4 → addItem returns false ✗ (4th merchant blocked)
  AND result: addedCount=3, merchantLimitExcluded=1
  AND toast shows: "تم إضافة 3 منتج للسلة"
  AND toast shows: "بعض المنتجات ماتضافتش — السلة ممكن تشيل منتجات من ٣ محلات بس"
  AND customer is navigated to /(home)/cart
```

**Expected Result:** PASS — 3 merchants added, 4th blocked with merchant limit toast.

### E2E-07: Reorder Merges with Existing Cart Items (AC6)

```
Scenario: Customer has existing cart items, reorder merges correctly
  GIVEN the customer already has items in cart:
    - "لبن كامل الدسم" (p1, qty=1) from "عم صابر — بقالة" (m1)
    - "بانادول" (p3, qty=2) from "صيدلية النور" (m2)
  AND the customer's last delivered order has:
    - "لبن كامل الدسم" (p1, qty=2) from m1
    - "جبنة بيضاء" (p2, qty=1) from m1
    - "حلاوة" (p4, qty=1) from "محل الحلويات" (m3)

  WHEN the customer taps "اطلب تاني"

  THEN backend returns all 3 reorder items in addedItems
  AND useCartStore.addItem() processes each item:
    - "لبن كامل الدسم" → existing product, quantity INCREMENTED (1 + 2 = 3)
    - "جبنة بيضاء" → new product from existing merchant m1, added
    - "حلاوة" → new product from new merchant m3 (3rd merchant), added
  AND cart now has 4 products from 3 merchants
  AND toast shows: "تم إضافة 3 منتج للسلة"
  AND customer is navigated to /(home)/cart
```

**Expected Result:** PASS — existing items incremented, new items added, merchant count correct.

### E2E-08: Reorder Merge with Existing Cart — 3-Merchant Limit Exceeded (AC5, AC6)

```
Scenario: Existing cart has 3 merchants, reorder item from 4th merchant blocked
  GIVEN the customer already has items from 3 merchants in cart:
    - m1: 1 item
    - m2: 1 item
    - m3: 1 item
  AND last delivered order has 2 items:
    - "شاي" from m1 (existing merchant) — available
    - "عصير" from m4 (new 4th merchant) — available

  WHEN the customer taps "اطلب تاني"

  THEN backend returns both items in addedItems
  AND useCartStore.addItem("شاي" from m1) → returns true (existing merchant)
  AND useCartStore.addItem("عصير" from m4) → returns false (4th merchant blocked)
  AND result: addedCount=1, merchantLimitExcluded=1
  AND toast shows: "تم إضافة 1 منتج للسلة"
  AND toast shows: "بعض المنتجات ماتضافتش — السلة ممكن تشيل منتجات من ٣ محلات بس"
  AND customer is navigated to /(home)/cart
```

**Expected Result:** PASS — existing merchant items added, 4th merchant blocked.

### E2E-09: Network Error During Reorder (AC7)

```
Scenario: Network fails during reorder API call
  GIVEN the customer has a previous delivered order
  AND there is no network connectivity (or server timeout)

  WHEN the customer taps "اطلب تاني" on the Home screen ReorderCard
  THEN the CTA button shows ActivityIndicator spinner
  AND POST /api/v1/orders/:orderId/reorder fails with network error

  THEN the spinner stops (isReordering = false)
  AND toast shows: "مفيش إنترنت — جرّب تاني"
  AND the customer stays on the Home screen
  AND no items are added to the cart
  AND cart state is unchanged
```

**Expected Result:** PASS — graceful error handling, user informed, no state corruption.

### E2E-10: ReorderCard Hidden for New Customers (AC1)

```
Scenario: New customer with no delivered orders sees no reorder card
  GIVEN the authenticated customer has no previous delivered orders
  AND getLastOrder() returns null

  WHEN the customer views the Home screen
  THEN the `ReorderCard` component returns null (not rendered)
  AND the space below category chips is not occupied by reorder card
  AND the popular products section appears directly after category chips
```

**Expected Result:** PASS — ReorderCard is hidden, no visual glitch.

### E2E-11: Reorder Screen — Full Order Details Display (AC8)

```
Scenario: Customer navigates to reorder screen with previous orders
  GIVEN the customer has a last delivered order:
    - orderId: "order-123"
    - createdAt: "2026-04-10T14:30:00.000Z"
    - items:
      - { productName: "لبن كامل الدسم", merchantName: "عم صابر", quantity: 2, unitPrice: 15.00 }
      - { productName: "جبنة بيضاء", merchantName: "عم صابر", quantity: 1, unitPrice: 20.00 }
    - totalAmount: 50.00

  WHEN the customer navigates to /(home)/reorder
  THEN the screen shows header "طلبك السابق" (Tajawal_700Bold, 24sp) with back button
  AND the order date is displayed in Arabic locale: "١٠ أبريل ٢٠٢٦"
  AND item list shows:
    | Product | Merchant | Qty | Price |
    |---------|----------|-----|-------|
    | لبن كامل الدسم | عم صابر | × 2 | 15.00 ج.م |
    | جبنة بيضاء | عم صابر | × 1 | 20.00 ج.م |
  AND total row shows: "المجموع: 50.00 ج.م"
  AND sticky bottom bar shows "اطلب تاني" CTA button
  AND the CTA button has accessibilityLabel="اطلب تاني — إعادة طلبك السابق"
  AND all touch targets ≥ 48dp (NFR-05.3)
  AND layout is RTL with Tajawal font throughout (NFR-05.1/NFR-05.4)

  WHEN the back button is tapped
  THEN navigation goes back to the previous screen
```

**Expected Result:** PASS — all order details displayed correctly in Arabic RTL.

### E2E-12: Reorder Screen — Empty State for New Customers (AC8)

```
Scenario: Customer with no orders navigates to reorder screen
  GIVEN the customer has never placed an order
  AND getLastOrderDetail() returns null

  WHEN the customer navigates to /(home)/reorder
  THEN header shows "طلبك السابق" with back button
  AND EmptyStateScreen is displayed with:
    - Icon: 📦
    - Message: "طلبك الأول بيستناك"
    - CTA button: "تصفح المنتجات"

  WHEN the customer taps "تصفح المنتجات"
  THEN navigation goes to /(home)/
```

**Expected Result:** PASS — empty state with warm message and navigation CTA.

### E2E-13: Reorder Screen — One-Tap Reorder from Screen (AC8, AC2)

```
Scenario: Customer reorders from the reorder screen (not home screen)
  GIVEN the customer is on /(home)/reorder with a previous order loaded
  AND all items are available

  WHEN the customer taps "اطلب تاني" CTA in the sticky bottom bar
  THEN the button shows ActivityIndicator
  AND the button is disabled during loading
  AND POST /api/v1/orders/:orderId/reorder is called
  AND on success, items are added to cart via useCartStore.addItem()
  AND toast shows: "تم إضافة X منتج للسلة"
  AND customer navigates to /(home)/cart
```

**Expected Result:** PASS — reorder works identically from both home screen and reorder screen.

### E2E-14: Reorder Screen — Network Error (AC7, AC8)

```
Scenario: Network fails during reorder from reorder screen
  GIVEN the customer is on /(home)/reorder with a previous order loaded
  AND network is unavailable

  WHEN the customer taps "اطلب تاني"
  THEN spinner shows on the CTA button
  AND request fails

  THEN spinner stops
  AND toast shows: "مفيش إنترنت — جرّب تاني"
  AND customer stays on the reorder screen
```

**Expected Result:** PASS — error handled gracefully on reorder screen.

### E2E-15: Reorder Screen — Loading Skeleton (AC8)

```
Scenario: Reorder screen shows skeleton during data fetch
  GIVEN the customer navigates to /(home)/reorder
  AND getLastOrderDetail() is still loading

  THEN the header "طلبك السابق" is visible
  AND SkeletonPlaceholder components are displayed:
    - 50% width skeleton for date
    - 3 full-width skeletons for item rows
    - 40% width skeleton for total

  WHEN data finishes loading
  THEN skeletons are replaced with actual order data
```

**Expected Result:** PASS — skeleton loading state matches design spec.

### E2E-16: Security — Cannot Reorder Another Customer's Order (AC2)

```
Scenario: Backend rejects reorder for non-owned order
  GIVEN customer A (uid: "customer-a") is authenticated
  AND order "order-xyz" belongs to customer B (uid: "customer-b")

  WHEN customer A calls POST /api/v1/orders/order-xyz/reorder
  THEN backend checks order.customerId !== "customer-a"
  AND returns 404 Not Found (NOT 403 — to avoid order enumeration)
  AND response body: { "message": "Order not found", "code": "ORDER_NOT_FOUND" }
  AND no items are exposed or added to any cart
```

**Expected Result:** PASS — ownership verified, no data leakage.

### E2E-17: Security — Only Delivered Orders Can Be Reordered (AC2)

```
Scenario: Backend rejects reorder for non-delivered orders
  GIVEN the customer has an order with status = 'pending'

  WHEN the customer calls POST /api/v1/orders/:orderId/reorder
  THEN backend checks order.status !== 'delivered'
  AND returns 400 Bad Request
  AND response body: { "message": "Only delivered orders can be reordered", "code": "ORDER_NOT_DELIVERED" }
```

**Expected Result:** PASS — only delivered orders eligible for reorder.

### E2E-18: Security — Invalid UUID Rejected (AC2)

```
Scenario: Backend rejects malformed orderId
  GIVEN the customer sends POST /api/v1/orders/not-a-uuid/reorder

  THEN ParseUUIDPipe validates the orderId parameter
  AND returns 400 Bad Request with validation error
  AND the request never reaches the service layer
```

**Expected Result:** PASS — UUID validation at controller level prevents bad input.

### E2E-19: Multi-tenancy — No Cross-Neighborhood Substitution (AC4)

```
Scenario: Merchant substitution only searches within customer's neighborhood
  GIVEN the customer is in neighborhood "nasr-city"
  AND their last order had "لبن كامل الدسم" from merchant m1 (is_active = false)
  AND merchant m5 in "maadi" (different neighborhood) carries "لبن كامل الدسم"
  AND no merchant in "nasr-city" carries "لبن كامل الدسم"

  WHEN the reorder is triggered
  THEN backend's alternative merchant lookup filters by neighborhoodId = "nasr-city"
  AND m5 from "maadi" is NOT found (cross-zone filtered out)
  AND the item is excluded with reason: "merchant_inactive"
```

**Expected Result:** PASS — neighborhood isolation enforced, no cross-zone data leakage.

---

## Coverage Summary

| Area | Tests | ACs Covered |
|------|-------|-------------|
| Backend API (unit) | 12 | AC2, AC3, AC4, AC8 |
| useReorder Hook (unit) | 5 | AC2, AC3, AC5, AC7 |
| Reorder Screen (component) | 8 | AC7, AC8 |
| Home Screen Integration (component) | 3 | AC1, AC2 |
| E2E User Flows | 19 | AC1–AC8 |
| **Total** | **47** | **AC1–AC8 ✅** |

### AC Coverage Matrix

| AC | Description | Tests |
|----|------------|-------|
| AC1 | ReorderCard visible/hidden on home | E2E-01, E2E-10, #26, #28 |
| AC2 | One-tap reorder, items added to cart | E2E-01, E2E-02, E2E-13, E2E-16, E2E-17, E2E-18, #1, #7, #8, #13, #27 |
| AC3 | Out-of-stock items excluded with notice | E2E-02, E2E-03, E2E-05, #2, #5, #6, #16 |
| AC4 | Inactive merchant auto-substitution | E2E-04, E2E-05, E2E-19, #3, #4, #9 |
| AC5 | 3-merchant limit during reorder | E2E-06, E2E-08, #15, #17 |
| AC6 | Merge with existing cart items | E2E-07, E2E-08 |
| AC7 | Network error handling | E2E-09, E2E-14, #14, #25 |
| AC8 | Reorder screen (order history view) | E2E-11, E2E-12, E2E-13, E2E-15, #10, #11, #12, #18–#24 |

---

## Code Review Fixes Applied During This Cycle

| # | File | Fix | Impact |
|---|------|-----|--------|
| 1 | `orders.controller.ts` | Added `ParseUUIDPipe` to `orderId` param | Prevents malformed UUID reaching service (E2E-18) |
| 2 | `orders.module.ts` | Added `PrismaModule` import | Matches project conventions |
| 3 | `useReorder.ts` | Fixed `allUnavailable` logic — now also checks `merchantLimitExcluded === 0` | Correct toast when all items blocked by merchant limit (E2E-17 behavior) |
