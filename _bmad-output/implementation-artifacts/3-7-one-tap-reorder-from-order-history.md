# Story 3.7: One-Tap Reorder from Order History

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a returning customer,
I want to reorder my last order with a single tap,
So that repeat purchases take seconds instead of rebuilding the cart from scratch.

## Acceptance Criteria

### AC1 — Reorder Shortcut Visible on Home Screen (Integration Check)
**Given** a customer who has placed at least one delivered order
**When** they view the Home screen
**Then** the `ReorderCard` component (created in Story 3.3) is visible below the category chips
**And** it displays "إعادة الطلب" title with item count and total from their most recent delivered order
**And** an "اطلب تاني" CTA button is present with minimum 48dp touch target

**Given** a new customer with no delivered orders
**When** they view the Home screen
**Then** the `ReorderCard` is hidden (returns `null`) — no reorder shortcut shown

### AC2 — One-Tap Reorder: Available Items Added to Cart
**Given** a customer taps "اطلب تاني" on the `ReorderCard`
**When** the reorder action begins
**Then** the button shows a loading spinner (no full-page spinner — point-action UX-DR21)
**And** the backend is called with `POST /api/v1/orders/:orderId/reorder`
**And** the backend returns a list of available items (product still exists, `is_available = true`, merchant `is_active = true`)
**And** each available item is added to the cart via `useCartStore.addItem()` with correct productId, merchantId, quantity, unitPrice, productName, merchantName
**And** after all items are added, the customer is navigated to the Cart screen `/(home)/cart`
**And** a success toast shows: "تم إضافة X منتج للسلة" (where X is the count of available items added)

### AC3 — Out-of-Stock Items Excluded with Notice
**Given** the reorder action is triggered
**When** one or more items from the previous order are now out-of-stock (`is_available = false`) or the product has been deleted
**Then** those items are excluded from the cart
**And** a notice toast shows: "X منتج مش متاح دلوقتي وماتضافوش" (where X is the count of unavailable items)
**And** all remaining available items are still added to the cart normally
**And** the customer is navigated to the Cart screen

**Given** ALL items from the previous order are now unavailable
**When** the reorder action completes
**Then** no items are added to the cart
**And** a toast shows: "كل المنتجات من الطلب السابق مش متاحة دلوقتي"
**And** the customer stays on the Home screen (no navigation)

### AC4 — Inactive Merchant Auto-Substitution
**Given** the reorder action is triggered
**When** the previous order's merchant for a specific item is no longer active (`is_active = false`)
**But** the same product (by name and category match) exists at another active merchant in the same neighborhood
**Then** the item is auto-assigned to the nearest alternative active merchant (PostGIS distance or simple nearest-by-id for MVP)
**And** the substituted merchant name appears in the cart as the new source merchant
**And** no manual selection is required from the customer (FR-03.9)

**Given** a merchant is inactive AND no alternative merchant carries the product
**When** the reorder is processed
**Then** the item is treated as unavailable (same as AC3) and excluded with notice

### AC5 — 3-Merchant Limit During Reorder
**Given** the reorder action adds items from multiple merchants
**When** the total distinct merchants (considering existing cart items + reorder items) would exceed 3
**Then** items from the 4th+ merchant are excluded
**And** a notice shows: "بعض المنتجات ماتضافتش — السلة ممكن تشيل منتجات من ٣ محلات بس"
**And** items from the first 3 merchants are added normally

### AC6 — Reorder with Existing Cart Items (Merge Behavior)
**Given** a customer already has items in their cart
**When** they tap "اطلب تاني"
**Then** the reorder items are MERGED into the existing cart (not replacing it)
**And** if a product already exists in the cart (same productId), its quantity is incremented
**And** the 3-merchant limit is enforced considering both existing and new items

### AC7 — Network Error Handling
**Given** the customer taps "اطلب تاني"
**When** the network request fails (timeout, no connectivity)
**Then** the loading spinner stops
**And** an error toast shows: "مفيش إنترنت — جرّب تاني"
**And** the customer stays on the Home screen

### AC8 — Reorder Screen (Order History View)
**Given** a customer navigates to the reorder screen `/(home)/reorder`
**When** the screen loads
**Then** it displays the most recent delivered order details:
  - Order date (Arabic formatted)
  - List of items with product name, quantity, unit price
  - Total amount
  - "اطلب تاني" CTA button at the bottom
**And** follows RTL layout with Tajawal font throughout (NFR-05.1/NFR-05.4)

**Given** a customer with no previous orders navigates to `/(home)/reorder`
**When** the screen renders
**Then** an `EmptyStateScreen` is shown with message: "طلبك الأول بيستناك"
**And** a CTA button "تصفح المنتجات" navigates to the Home screen

## Tasks / Subtasks

### Task 1 — Shared Types: Extend Reorder Types (AC: 2, 3, 4, 8)
- [x] 1.1 Update `packages/shared-types/src/reorder.types.ts`:
  ```typescript
  export interface LastOrderSummary {
    orderId: string
    itemCount: number
    totalAmount: number
    createdAt: string // ISO 8601
  }

  export interface LastOrderDetail {
    orderId: string
    items: ReorderItem[]
    totalAmount: number
    createdAt: string // ISO 8601
  }

  export interface ReorderItem {
    productId: string
    productName: string
    merchantId: string
    merchantName: string
    quantity: number
    unitPrice: number
  }

  export interface ReorderResponse {
    addedItems: ReorderItem[]
    excludedItems: ExcludedReorderItem[]
    substitutedMerchants: MerchantSubstitution[]
  }

  export interface ExcludedReorderItem {
    productId: string
    productName: string
    reason: 'out_of_stock' | 'merchant_inactive' | 'product_deleted'
  }

  export interface MerchantSubstitution {
    productId: string
    originalMerchantId: string
    originalMerchantName: string
    newMerchantId: string
    newMerchantName: string
  }
  ```
- [x] 1.2 Export new types from `packages/shared-types/src/index.ts`:
  ```typescript
  export type { LastOrderSummary, LastOrderDetail, ReorderItem, ReorderResponse, ExcludedReorderItem, MerchantSubstitution } from './reorder.types'
  ```

### Task 2 — Backend: Reorder Endpoint with Availability Check + Merchant Substitution (AC: 2, 3, 4)
- [x] 2.1 Create `backend/api/src/modules/orders/dto/reorder-order.dto.ts`:
  - `orderId`: `@IsUUID()`, from route param (validated in controller)
- [x] 2.2 Create `backend/api/src/modules/orders/orders.module.ts` (if not existing):
  - Register `OrdersController`, `OrdersService`
  - Import `PrismaModule`
- [x] 2.3 Create `backend/api/src/modules/orders/orders.service.ts`:
  ```typescript
  async reorder(orderId: string, customerId: string, neighborhoodId: string): Promise<ReorderResponse> {
    // 1. Fetch order + order items with product and merchant info
    //    WHERE order.id = orderId AND order.customer_id = customerId AND order.status = 'delivered'
    //    INCLUDE items with product { isAvailable, merchant { isActive, name } }
    //
    // 2. For each order item:
    //    a. Product exists AND is_available AND merchant is_active → addedItems
    //    b. Product exists AND is_available AND merchant NOT active →
    //       Find alternative merchant in same neighborhood:
    //       SELECT m.* FROM merchants m
    //       JOIN products p ON p.merchant_id = m.id
    //       WHERE p.name = originalProduct.name
    //         AND p.category = originalProduct.category
    //         AND p.neighborhood_id = :neighborhoodId
    //         AND p.is_available = true
    //         AND m.is_active = true
    //         AND m.id != originalMerchant.id
    //       LIMIT 1
    //       If found → addedItems + substitutedMerchants
    //       If not found → excludedItems (reason: 'merchant_inactive')
    //    c. Product NOT available → excludedItems (reason: 'out_of_stock')
    //    d. Product deleted → excludedItems (reason: 'product_deleted')
    //
    // 3. Return { addedItems, excludedItems, substitutedMerchants }
  }
  ```
  - **Security**: Verify `order.customer_id === customerId` — never let customer reorder someone else's order
  - **Multi-tenancy**: All queries include `neighborhood_id`
  - **Batch queries**: Load all items + products + merchants in one Prisma include, not N+1
- [x] 2.4 Create `backend/api/src/modules/orders/orders.controller.ts`:
  - `POST /api/v1/orders/:orderId/reorder` — protected by `CustomerGuard`
  - Extracts `customerId` and `neighborhoodId` from Firebase token claims
  - Request param: `orderId` (UUID)
  - Returns `{ data: ReorderResponse }`
- [x] 2.5 Register `OrdersModule` in `backend/api/src/app.module.ts`
- [x] 2.6 Create `backend/api/src/modules/orders/__tests__/orders.service.spec.ts`:
  - Test: all items available → returns all in `addedItems`, empty `excludedItems`
  - Test: one item out of stock → excluded with reason `out_of_stock`
  - Test: merchant inactive, alternative found → item in `addedItems` + `substitutedMerchants` entry
  - Test: merchant inactive, no alternative → excluded with reason `merchant_inactive`
  - Test: product deleted → excluded with reason `product_deleted`
  - Test: all items unavailable → returns empty `addedItems`
  - Test: order not found or not owned by customer → throws `NotFoundException`
  - Test: order not in 'delivered' status → throws `BadRequestException`
  - Test: neighborhood_id filtering — no cross-zone product access

### Task 3 — Backend: Last Order Detail Endpoint (AC: 8)
- [x] 3.1 Add to `OrdersController`:
  - `GET /api/v1/customers/me/last-order/details` — protected by `CustomerGuard`
  - Returns `{ data: LastOrderDetail | null }`
- [x] 3.2 Add to `OrdersService`:
  ```typescript
  async getLastOrderDetail(customerId: string): Promise<LastOrderDetail | null> {
    // Find most recent delivered order for customer
    // Include order items with product name, merchant name
    // Return null if no delivered orders
  }
  ```
- [x] 3.3 Add test cases to `orders.service.spec.ts`:
  - Test: customer has delivered orders → returns latest with items
  - Test: customer has no delivered orders → returns null
  - Test: only returns 'delivered' status orders (not pending/cancelled)

### Task 4 — API Client: Add Reorder Functions (AC: 2, 8)
- [x] 4.1 Add to `packages/api-client/src/index.ts`:
  ```typescript
  // ─── Reorder Endpoints — Story 3.7 ───────────────────────────────────────

  import type { ReorderResponse, LastOrderDetail } from '@hamama/shared-types'

  /**
   * Reorder a previous delivered order.
   * Backend checks item availability and performs merchant substitution.
   * Story 3.7 AC2/AC3/AC4.
   */
  export async function reorderOrder(
    idToken: string,
    orderId: string,
  ): Promise<ReorderResponse> {
    return postAuthenticatedWithBody<ReorderResponse>(
      `/orders/${encodeURIComponent(orderId)}/reorder`,
      idToken,
      {},
    )
  }

  /**
   * Get full details of the last delivered order (items, quantities, prices).
   * Story 3.7 AC8.
   */
  export async function getLastOrderDetail(
    idToken: string,
  ): Promise<LastOrderDetail | null> {
    return getAuthenticated<LastOrderDetail | null>(
      '/customers/me/last-order/details',
      idToken,
    )
  }
  ```
- [x] 4.2 Add `ORDER_KEYS.lastOrderDetail` to `apps/customer/constants/query-keys.ts`:
  ```typescript
  export const ORDER_KEYS = {
    lastOrder: ['orders', 'last'] as const,
    lastOrderDetail: ['orders', 'last', 'detail'] as const,
  } as const
  ```

### Task 5 — Customer App: useReorder Hook (AC: 2, 3, 4, 5, 6, 7)
- [x] 5.1 Create `apps/customer/hooks/useReorder.ts`:
  - Uses TanStack Query `useMutation` (on-demand action, not useQuery)
  - Calls `reorderOrder()` from `@hamama/api-client`
  - Gets `idToken` from Firebase auth
  - On success:
    1. Iterate `response.addedItems` → call `useCartStore.addItem()` for each
    2. Track which items were blocked by 3-merchant limit
    3. Compile result: `{ addedCount, excludedCount, merchantLimitCount, allUnavailable }`
  - Returns `{ reorder, isReordering, result, error }`
  ```typescript
  interface UseReorderResult {
    reorder: (orderId: string) => void
    isReordering: boolean
    result: ReorderResult | null
    error: Error | null
  }

  interface ReorderResult {
    addedCount: number
    excludedCount: number
    merchantLimitExcluded: number
    substitutedCount: number
    allUnavailable: boolean
  }
  ```

### Task 6 — Customer App: Update Home Screen Reorder Flow (AC: 1, 2, 3, 7)
- [x] 6.1 Update `apps/customer/app/(home)/index.tsx` — `handleReorder` function:
  - **Old behavior** (Story 3.3): `router.push('/(home)/reorder')`
  - **New behavior** (Story 3.7): Call `useReorder().reorder(lastOrderData.orderId)` directly
  - On success:
    - If items added → show success toast + navigate to `/(home)/cart`
    - If items excluded → show exclusion toast
    - If all unavailable → show "كل المنتجات مش متاحة" toast, stay on home
  - On error → show "مفيش إنترنت — جرّب تاني" toast
  - Loading state passed to `ReorderCard` — button shows spinner
- [x] 6.2 Update `ReorderCard` component to support loading state on button:
  - `ReorderCard` already accepts `loading` prop but uses it for skeleton
  - Add `reordering?: boolean` prop → shows `ActivityIndicator` on the CTA button instead of text
  - Touch is disabled when `reordering` is true

### Task 7 — Customer App: Reorder Screen Implementation (AC: 8)
- [x] 7.1 Replace `apps/customer/app/(home)/reorder.tsx` shell with full implementation:
  - **Layout (top to bottom)**:
    1. Header: "طلبك السابق" (Tajawal_700Bold, 24sp) with back button
    2. Order date (Arabic locale — `toLocaleDateString('ar-EG')`)
    3. List of order items: product name, quantity ("× X"), unit price
    4. Total amount row: "المجموع: X.XX ج.م"
    5. Sticky bottom bar: "اطلب تاني" CTA button
  - **Data loading**: Uses `useQuery` with `ORDER_KEYS.lastOrderDetail` → calls `getLastOrderDetail()`
  - **Loading state**: Skeleton placeholders for items list
  - **Empty state**: `EmptyStateScreen` with "طلبك الأول بيستناك" + CTA "تصفح المنتجات" → navigates to `/(home)/`
  - **Reorder action**: Same `useReorder` hook — button shows spinner during reorder
  - **Accessibility**:
    - Item rows: `accessibilityLabel="[product name] — الكمية: X — السعر: X جنيه"`
    - CTA button: `accessibilityLabel="اطلب تاني — إعادة طلبك السابق"`
    - All touch targets ≥ 48dp (NFR-05.3)
  - **Styling**: `lightColors`, `spacing` from `@hamama/ui`, RTL layout, Tajawal font
- [x] 7.2 Create `apps/customer/app/(home)/__tests__/reorder.test.tsx`:
  - Test: renders order items when last order exists
  - Test: shows order date in Arabic format
  - Test: shows total amount
  - Test: shows empty state when no previous order
  - Test: "تصفح المنتجات" navigates to home
  - Test: tapping "اطلب تاني" triggers reorder mutation
  - Test: shows loading spinner during reorder
  - Test: shows error toast on network failure

### Task 8 — Backend Unit Tests (AC: 2, 3, 4)
- [x] 8.1 Ensure all backend tests pass: `pnpm --filter api test`
- [x] 8.2 Orders reorder service: 9 test cases (see Task 2.6)
- [x] 8.3 Last order detail: 3 test cases (see Task 3.3)

### Task 9 — Customer App Unit Tests (AC: 1–8)
- [x] 9.1 Reorder screen: 8 test cases (see Task 7.2)
- [x] 9.2 useReorder hook: test success path, error path, merchant limit handling
- [x] 9.3 Home screen integration: test reorder button shows spinner, navigates to cart on success

## Dev Notes

### Architecture Overview — Reorder Data Flow

```
Customer App                                     Backend API                       PostgreSQL
     │                                                │                                │
     │  [Customer taps "اطلب تاني" on ReorderCard]     │                                │
     │                                                │                                │
     │  1. useReorder hook calls                       │                                │
     │     POST /orders/:orderId/reorder ────────────>│                                │
     │     Authorization: Bearer <ID token>           │                                │
     │                                                │  SELECT o.*, oi.*, p.*, m.*    │
     │                                                │  FROM orders o                  │
     │                                                │  JOIN order_items oi            │
     │                                                │  JOIN products p                │
     │                                                │  JOIN merchants m               │
     │                                                │  WHERE o.id = :orderId          │
     │                                                │    AND o.customer_id = :cId     │
     │                                                │    AND o.status = 'delivered'   │
     │                                                │<──── order + items + products ──│
     │                                                │                                │
     │                                                │  For each item:                │
     │                                                │    p.is_available AND           │
     │                                                │    m.is_active?                 │
     │                                                │    YES → addedItems            │
     │                                                │    NO (merchant inactive) →    │
     │                                                │      Find alt merchant:        │
     │                                                │      SELECT m2.* FROM merchants│
     │                                                │      WHERE same product name   │
     │                                                │        AND same neighborhood   │
     │                                                │        AND m2.is_active = true │
     │                                                │      Found → substitute        │
     │                                                │      Not found → exclude       │
     │                                                │    NO (product) → exclude      │
     │                                                │                                │
     │<── { data: { addedItems, excludedItems,        │                                │
     │       substitutedMerchants } } ────────────────│                                │
     │                                                │                                │
     │  2. For each addedItem:                        │                                │
     │     useCartStore.addItem(item)                 │                                │
     │     (respects 3-merchant limit)                │                                │
     │                                                │                                │
     │  3. Show toast:                                │                                │
     │     Success → "تم إضافة X منتج للسلة"          │                                │
     │     Excluded → "Y منتج مش متاح وماتضافوش"     │                                │
     │     All unavailable → stay on Home             │                                │
     │                                                │                                │
     │  4. Navigate to /(home)/cart                   │                                │
```

### Cart State Architecture — Reorder Merging

```
┌──────────────────────────────────────────────────────────────┐
│ Zustand Cart Store — Reorder Merge Logic                      │
│                                                              │
│  Existing cart items: [A from Merchant1, B from Merchant2]   │
│  Reorder items: [A from Merchant1, C from Merchant3]         │
│                                                              │
│  Result after merge:                                         │
│  ├── A from Merchant1 — quantity INCREMENTED (existing +     │
│  │   reorder quantity)                                       │
│  ├── B from Merchant2 — unchanged                            │
│  └── C from Merchant3 — ADDED as new item                   │
│                                                              │
│  3-Merchant Limit: if Merchant3 would be the 4th merchant,  │
│  item C is excluded from reorder (counted in merchantLimit)  │
└──────────────────────────────────────────────────────────────┘
```

**CRITICAL**: `addItem()` already handles:
- Same product incrementing (by `productId` match)
- 3-merchant limit enforcement (returns `false`)
- Derived state recalculation (totals, merchant count)

The `useReorder` hook iterates `addedItems` and calls `addItem()` for each — no special merge logic needed in the store.

### Database Schema (Existing — Minimal Changes)

**No new tables required.** Reorder reads existing tables:

```sql
-- orders table: find last delivered order for customer
SELECT * FROM orders
WHERE customer_id = :customerId AND status = 'delivered'
ORDER BY created_at DESC LIMIT 1;

-- order_items + products + merchants: check availability
SELECT oi.*, p.name, p.is_available, p.category, m.is_active, m.name as merchant_name
FROM order_items oi
JOIN products p ON oi.product_id = p.id
JOIN merchants m ON oi.merchant_id = m.id
WHERE oi.order_id = :orderId;

-- Alternative merchant lookup (when original merchant inactive):
SELECT m.id, m.name FROM merchants m
JOIN products p ON p.merchant_id = m.id
WHERE p.name = :productName
  AND p.category = :productCategory
  AND p.neighborhood_id = :neighborhoodId
  AND p.is_available = true
  AND m.is_active = true
  AND m.id != :originalMerchantId
LIMIT 1;
```

**Index usage**: `idx_orders_status`, `idx_orders_neighborhood_id`, `idx_products_neighborhood_id`, `idx_products_is_available`, `idx_merchants_neighborhood_id` — all existing from Story 1.2 migration.

### Existing Components to REUSE (Do NOT recreate)

| Component | File | Created In | Usage in This Story |
|---|---|---|---|
| `ReorderCard` | `apps/customer/components/ReorderCard.tsx` | Story 3.3 | **UPDATE** — add `reordering` prop for button spinner |
| `EmptyStateScreen` | `apps/customer/components/EmptyStateScreen.tsx` | Story 3.3 | Reorder screen empty state |
| `CartBadge` | `apps/customer/components/CartBadge.tsx` | Story 3.3 | NOT shown on reorder screen |
| `useCartStore` | `apps/customer/stores/cart.store.ts` | Story 3.6 | `addItem()` for each reorder item |
| `useLocationStore` | `apps/customer/stores/location.store.ts` | Story 3.1 | Not needed — backend uses token claims |
| `lightColors`, `spacing` | `@hamama/ui` | Story 1.6 | Design tokens |
| `SkeletonPlaceholder` | `@hamama/ui` | Story 1.6 | Loading state in reorder screen |
| `CustomerGuard` | `backend/api/src/common/guards/customer.guard.ts` | Story 1.3 | Protect reorder endpoint |
| `ORDER_KEYS` | `apps/customer/constants/query-keys.ts` | Story 3.3 | `lastOrder`, `lastOrderDetail` keys |
| `getLastOrder` | `@hamama/api-client` | Story 3.3 | Home screen reorder card data (unchanged) |
| `validateCart` | `@hamama/api-client` | Story 3.6 | NOT used — reorder has its own endpoint with availability checking |

### CRITICAL: Do NOT Modify These Files (Owned by Other Stories)

- `apps/customer/components/ShopProductCard.tsx` — reuse as-is (Story 3.3)
- `apps/customer/components/EmptyStateScreen.tsx` — reuse as-is (Story 3.3)
- `apps/customer/components/CartBadge.tsx` — reuse as-is (Story 3.3)
- `apps/customer/components/CategoryChips.tsx` — not related (Story 3.3)
- `apps/customer/stores/location.store.ts` — read-only (Story 3.1)
- `apps/customer/stores/cart.store.ts` — use addItem() API only; do NOT modify store logic (Story 3.6)
- `apps/customer/components/MultiShopCartSummary.tsx` — not related (Story 3.6)
- `apps/customer/app/(home)/cart.tsx` — not modified (Story 3.6)
- `apps/customer/hooks/useCartValidation.ts` — not related (Story 3.6)

### Files Modified by This Story (Carefully Scoped)

- `apps/customer/components/ReorderCard.tsx` — add `reordering` boolean prop for CTA button loading spinner
- `apps/customer/app/(home)/index.tsx` — change `handleReorder` from router.push to useReorder hook call
- `apps/customer/constants/query-keys.ts` — add `lastOrderDetail` key

**IMPORTANT**: Only modify the specific functions/props listed — do NOT change any other logic in these files.

### Project Structure Notes

**Files to CREATE:**

Shared Types:
- No new files — update `packages/shared-types/src/reorder.types.ts` (add new interfaces)

Backend:
- `backend/api/src/modules/orders/orders.module.ts`
- `backend/api/src/modules/orders/orders.controller.ts`
- `backend/api/src/modules/orders/orders.service.ts`
- `backend/api/src/modules/orders/dto/reorder-order.dto.ts`
- `backend/api/src/modules/orders/__tests__/orders.service.spec.ts`

Customer App (create):
- `apps/customer/hooks/useReorder.ts`
- `apps/customer/app/(home)/__tests__/reorder.test.tsx`

**Files to MODIFY:**

Shared Types:
- `packages/shared-types/src/reorder.types.ts` — add LastOrderDetail, ReorderItem, ReorderResponse, etc.
- `packages/shared-types/src/index.ts` — export new reorder types

Backend:
- `backend/api/src/app.module.ts` — register OrdersModule

Customer App:
- `apps/customer/app/(home)/reorder.tsx` — full rewrite from shell
- `apps/customer/app/(home)/index.tsx` — update handleReorder to use useReorder hook
- `apps/customer/components/ReorderCard.tsx` — add `reordering` prop
- `apps/customer/constants/query-keys.ts` — add lastOrderDetail key

API Client:
- `packages/api-client/src/index.ts` — add `reorderOrder()` and `getLastOrderDetail()` functions

### Dependencies Already Installed (from previous stories)
- `@tanstack/react-query` ^5.0.0 ✓ — for `useMutation` (reorder) + `useQuery` (last order detail)
- `zustand` ^5.0.0 ✓ — cart store addItem()
- `expo-router` v4 ✓ — for navigation
- `@hamama/ui` ✓ — design tokens
- `@hamama/shared-types` ✓ — extend with reorder types
- `@hamama/api-client` ✓ — extend with reorder functions
- `class-validator` + `class-transformer` ✓ — for DTO validation
- `firebase/auth` ✓ — for idToken
- `@prisma/client` ✓ — for database queries

### No New Dependencies Required
All functionality uses existing packages. `ToastAndroid`, `Alert`, `ActivityIndicator`, `FlatList` are React Native core.

### Key UX Requirements (from UX Specification)

- **One-tap reorder (FR-03.9)**: "Reorder" shortcut on home screen pre-populates cart from last order in one action [Source: prd.md § FR-03.9]
- **ReorderCard (Story 3.3 AC6)**: Already shows last order summary on home screen — this story adds the actual reorder action [Source: epics.md § Story 3.3]
- **Cart-first behavior**: Reorder adds items to cart, not directly places an order — customer still reviews in cart then proceeds to checkout [Source: ux-design-specification.md § Cart-First UX]
- **No manual merchant selection**: If merchant inactive, nearest alternative auto-assigned (FR-03.4, FR-03.9) [Source: epics.md § Story 3.7 AC]
- **Immediate feedback**: Button spinner during API call (UX-DR21: spinners for point-action button loading) [Source: ux-design-specification.md § Loading States]
- **Toast feedback**: Success + exclusion notices via toast (2-second duration) [Source: ux-design-specification.md § Feedback Patterns]
- **Touch targets**: "اطلب تاني" button ≥ 48dp (NFR-05.3)
- **RTL layout**: Tajawal font, Arabic text throughout (NFR-05.1, NFR-05.4)
- **Empty state with CTA**: Warm message + navigation for no-order users (UX-DR15) [Source: ux-design-specification.md § Empty State Patterns]
- **Repeat order habit loop**: This feature is a core retention driver — office worker persona (الموظف) primary use case [Source: ux-design-specification.md § Persona Table, prd.md § Retention Signal]

### Security Notes
- Reorder endpoint protected by `CustomerGuard` — unauthenticated requests rejected
- **CRITICAL**: Backend MUST verify `order.customer_id === authenticated customerId` — never allow reordering another customer's order
- All Prisma queries use parameterized input — SQL injection not possible
- `neighborhood_id` included in alternative merchant lookup — prevents cross-zone data leakage
- Order status checked: only 'delivered' orders can be reordered — prevents reordering pending/cancelled orders
- UUID validation on `orderId` route param — prevents injection

### Performance Notes
- Reorder API: single Prisma query with `include` for items + products + merchants (no N+1)
- Alternative merchant lookup: executed only for items with inactive merchants (usually 0)
- Cart addItem() is pure Zustand state update per item — no API calls during cart population
- `getLastOrder` (home screen) is already cached by React Query — no extra requests
- `getLastOrderDetail` (reorder screen) cached separately — staleTime appropriate for order history
- Reorder screen renders from React Query cache after first load

### Previous Story Intelligence (from Story 3.6)

**Patterns established:**
- Cart store `addItem()` returns `boolean` — `false` when 3-merchant limit hit (reuse this)
- Toast pattern for merchant limit: `ToastAndroid.show()` on Android, `Alert.alert()` on iOS
- Cart screen handles unavailable items via highlighting — but reorder doesn't need this (items are pre-validated by backend)
- `postAuthenticatedWithBody` helper in api-client for authenticated POST with body
- `useMutation` pattern from TanStack Query for on-demand actions (e.g., cart validation)

**Learnings applied:**
- Do NOT use `useQuery` for reorder action — it's an on-demand mutation, not auto-fetching data
- Toast messages should be in Egyptian colloquial Arabic (مصري), not فصحى
- Test files co-located in `__tests__/` directories
- All API responses wrapped in `{ data: T }` format

### Deferred Work (Explicit Boundaries)
| Feature | Deferred To | Notes |
|---|---|---|
| Reorder from ANY past order (not just last) | Future | MVP only supports last delivered order |
| Order history screen with list of past orders | Epic 4+ | This story only has last-order reorder |
| Edit reorder items before adding to cart | Future | MVP adds all available items directly |
| Reorder notifications ("طلبك اللي فات جاهز تاني!") | Future | Push notification for repeat orders |
| Price change detection in reorder | Future | If product price changed since last order, MVP uses current price silently |
| Reorder frequency analytics | PostHog | Event tracking for reorder usage (instrumented but not analyzed in MVP) |

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 3.7: One-Tap Reorder from Order History]
- [Source: _bmad-output/planning-artifacts/prd.md#FR-03.9 — Reorder shortcut pre-populates cart]
- [Source: _bmad-output/planning-artifacts/architecture.md#Decision 1 — Order Lifecycle, orders + order_items schema]
- [Source: _bmad-output/planning-artifacts/architecture.md#State Management Patterns — Cart state Zustand ONLY]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Feedback Patterns, Loading States, Empty States]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Persona: الموظف — Quick reorders, order history]
- [Source: _bmad-output/implementation-artifacts/3-6-multi-merchant-cart-management.md — cart.store addItem pattern]
- [Source: _bmad-output/implementation-artifacts/3-3-home-screen-balanced-and-personalized-layout.md — ReorderCard, getLastOrder]
- [Source: hamama-monorepo/apps/customer/components/ReorderCard.tsx — existing component]
- [Source: hamama-monorepo/apps/customer/app/(home)/reorder.tsx — shell to replace]
- [Source: hamama-monorepo/apps/customer/stores/cart.store.ts — addItem() with 3-merchant limit]
- [Source: hamama-monorepo/packages/shared-types/src/reorder.types.ts — existing LastOrderSummary]
- [Source: hamama-monorepo/packages/shared-types/src/order.types.ts — Order, OrderItem, OrderStatus]
- [Source: hamama-monorepo/backend/api/prisma/schema.prisma — Order, OrderItem, Product, Merchant models]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6 (GitHub Copilot)

### Debug Log References

### Completion Notes List

### File List
