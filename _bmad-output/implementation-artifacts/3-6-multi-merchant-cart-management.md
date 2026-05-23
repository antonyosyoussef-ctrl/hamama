# Story 3.6: Multi-Merchant Cart Management

Status: done

## Story

As a customer,
I want to view and manage my cart with items from multiple shops grouped clearly by merchant,
So that my multi-shop order feels like one seamless purchase.

## Acceptance Criteria

### AC1 — Cart Screen: Items Grouped by Merchant (MultiShopCartSummary)
**Given** a customer who has added items from 1–3 merchants
**When** they open the cart screen (`/(home)/cart`)
**Then** the `MultiShopCartSummary` component renders items grouped by merchant
**And** each merchant group has a section header showing the merchant photo (circular thumbnail) and merchant name (Tajawal_700Bold)
**And** within each group, every item shows: product name, quantity, unit price, and line total (quantity × unit price)
**And** each merchant group has a subtotal row below its items (e.g., "المجموع: ١٥.٠٠ ج.م")
**And** below all merchant groups, a single unified delivery fee row is displayed (never per-merchant)
**And** a grand total row is always visible at the bottom: items total + delivery fee
**And** the layout follows RTL with Tajawal font throughout (NFR-05.1/NFR-05.4)

### AC2 — Quantity Adjustment (+/-)
**Given** a customer views an item in the cart
**When** they tap the "+" button
**Then** the item quantity increments by 1
**And** the merchant subtotal and grand total update immediately (optimistic UI — no loading spinner)
**And** the `CartBadge` FAB total count updates immediately

**Given** a customer views an item with quantity > 1
**When** they tap the "−" button
**Then** the item quantity decrements by 1
**And** subtotals and grand total update immediately

**Given** a customer views an item with quantity = 1
**When** they tap the "−" button
**Then** the item is removed from the cart entirely (same as swipe-to-remove)

### AC3 — Remove Item (Swipe or Tap)
**Given** a customer views a cart item
**When** they tap the "حذف" (delete) button on the item row
**Then** the item is removed from the cart
**And** the merchant subtotal and grand total recalculate immediately

**Given** a customer removes the last item from a particular merchant
**When** the item is deleted
**Then** that merchant's entire section disappears from the cart view automatically
**And** `merchantCount` in the cart store decrements

### AC4 — 3-Merchant Limit Enforcement
**Given** a customer already has items from 3 different merchants in the cart
**When** they try to add an item from a 4th merchant (from search, category, or home screen)
**Then** the item is NOT added
**And** a toast notification appears: "السلة ممكن تشيل منتجات من ٣ محلات بس"
**And** the cart store state does not change

### AC5 — Empty Cart State
**Given** a customer opens the cart with zero items
**When** the cart screen renders
**Then** an `EmptyStateScreen` is shown with message: "السلة فاضية — ابدأ التسوق!"
**And** a CTA button "تصفح المنتجات" navigates to the Home screen
**And** the "إتمام الطلب" (checkout) button is hidden
**And** the delivery fee row and grand total are hidden

### AC6 — Out-of-Stock Item Warning at Checkout
**Given** a customer has items in the cart and one or more items become unavailable
**When** the customer taps "إتمام الطلب" (proceed to checkout)
**Then** a pre-checkout availability check runs via `POST /api/v1/cart/validate`
**And** any unavailable item is highlighted with a red inline warning: "هذا المنتج مش متاح دلوقتي"
**And** checkout is blocked — the user must remove or replace unavailable items first
**And** available items remain untouched in the cart

### AC7 — Running Total Always Visible
**Given** a customer has items in the cart
**When** they scroll through the cart item list
**Then** a sticky bottom bar always shows: grand total (items + delivery fee) + "إتمام الطلب" button
**And** the grand total updates in real time as items are added/removed/adjusted
**And** the delivery fee amount is shown explicitly (e.g., "التوصيل: ١٥.٠٠ ج.م") — never hidden

### AC8 — Cart Persistence Across App Restarts
**Given** a customer adds items to the cart
**When** they close and reopen the app
**Then** all cart items, quantities, and merchant grouping are preserved exactly as before
**And** the cart store hydrates from AsyncStorage on app startup (already wired in Story 3.3 stub)

### AC9 — Loading State for Availability Validation
**Given** the customer taps "إتمام الطلب"
**When** the availability check is in progress
**Then** the checkout button shows a loading spinner (not skeleton — point-action per UX-DR21)
**And** cart items are not editable during validation
**And** if network fails, an error message appears: "مفيش إنترنت — جرّب تاني"

### AC10 — Tablet Layout (Responsive)
**Given** a customer on a tablet device (≥ 600dp width)
**When** the cart screen renders
**Then** the cart uses a wider layout with more horizontal space for merchant sections
**And** the sticky checkout bar remains at the bottom (UX-DR18)

## Tasks / Subtasks

### Task 1 — Shared Types: Add Cart Validation Types (AC: 6)
- [x] 1.1 Add to `packages/shared-types/src/cart.types.ts` (new file):
  ```typescript
  export interface CartValidationRequest {
    items: Array<{
      productId: string
      merchantId: string
      quantity: number
    }>
    neighborhoodId: string
  }

  export interface CartValidationResponse {
    valid: boolean
    unavailableItems: Array<{
      productId: string
      productName: string
      reason: 'out_of_stock' | 'merchant_inactive'
    }>
  }
  ```
- [x] 1.2 Export new types from `packages/shared-types/src/index.ts`

### Task 2 — Backend: Cart Validation Endpoint (AC: 6, 9)
- [x] 2.1 Create `backend/api/src/modules/cart/cart.module.ts`:
  - Register `CartController`, `CartService`
  - Import `PrismaModule` (or shared DB module)
- [x] 2.2 Create `backend/api/src/modules/cart/dto/validate-cart.dto.ts`:
  - `items`: array of `{ productId: @IsUUID(), merchantId: @IsUUID(), quantity: @IsInt() @Min(1) }`
  - `neighborhoodId`: `@IsUUID()`, required
  - Use `@ValidateNested({ each: true })` and `@Type(() => CartItemDto)` for array items
- [x] 2.3 Create `backend/api/src/modules/cart/cart.service.ts`:
  ```typescript
  async validateCart(dto: ValidateCartDto): Promise<CartValidationResult> {
    // Query all product IDs in one batch: WHERE id IN (...) AND neighborhood_id = :nId
    // Check: product.is_available === true AND merchant.is_active === true
    // Return: { valid: boolean, unavailableItems: [...] }
  }
  ```
  - **Batch query**: single SQL query for all product IDs — NOT N+1 per item
  - **Security**: All parameters through Prisma parameterized queries
  - **Multi-tenancy**: MUST include `neighborhood_id` in WHERE clause
- [x] 2.4 Create `backend/api/src/modules/cart/cart.controller.ts`:
  - `POST /api/v1/cart/validate` — protected by `CustomerGuard`
  - Request body: `ValidateCartDto`
  - Returns `{ data: CartValidationResponse }`
- [x] 2.5 Register `CartModule` in `app.module.ts`
- [x] 2.6 Create `backend/api/src/modules/cart/__tests__/cart.service.spec.ts`:
  - Test: all items available → returns `{ valid: true, unavailableItems: [] }`
  - Test: one item out of stock → returns `{ valid: false, unavailableItems: [{ reason: 'out_of_stock' }] }`
  - Test: merchant inactive → returns `{ valid: false, unavailableItems: [{ reason: 'merchant_inactive' }] }`
  - Test: mixed — some available, some not
  - Test: empty items array → returns `{ valid: true }`
  - Test: filters by neighborhood_id (no cross-zone leakage)

### Task 3 — API Client: Add Cart Validation Function (AC: 6)
- [x] 3.1 Add to `packages/api-client/src/index.ts`:
  ```typescript
  export async function validateCart(
    idToken: string,
    request: CartValidationRequest,
  ): Promise<CartValidationResponse>
  ```
  - Calls `POST /api/v1/cart/validate` with JSON body
  - Authorization: `Bearer <idToken>`

### Task 4 — Zustand Cart Store: Full Implementation (AC: 1–5, 7, 8)
- [x] 4.1 Upgrade `apps/customer/stores/cart.store.ts` from stub to full implementation:
  - **Keep existing interface compatible** — `addItem()`, `removeItem()`, `clear()` signatures stay the same
  - Add `updateQuantity(productId: string, delta: number)`:
    - If resulting quantity < 1, remove the item entirely
    - Recalculate `totalItems`, `merchantCount`, `subtotalByMerchant`, `grandTotal`
  - Add `getItemsByMerchant()`: returns items grouped as `Map<string, CartItem[]>`
  - Add computed `subtotalByMerchant: Record<string, number>` — keyed by merchantId
  - Add computed `itemsTotal: number` — sum of all `quantity × unitPrice`
  - Add computed `deliveryFee: number` — hardcoded MVP constant (e.g., `15.00` EGP) — extracted as `DELIVERY_FEE_EGP` constant
  - Add computed `grandTotal: number` — `itemsTotal + deliveryFee` (0 when cart empty)
  - Add `MAX_MERCHANTS = 3` enforcement in `addItem()`:
    - If adding item from new merchant and `merchantCount >= 3`, return `false` (item NOT added)
    - Return `true` on success
  - **Persistence**: keep existing `persist` + `createJSONStorage(AsyncStorage)` — name: `'hamama_cart'`
  - **CRITICAL**: Cart state in Zustand ONLY — never in React Query [Source: architecture.md]
- [x] 4.2 Create `apps/customer/stores/__tests__/cart.store.test.ts`:
  - Test: addItem — new item added, totals recalculate
  - Test: addItem — existing product increments quantity
  - Test: addItem — 4th merchant blocked, returns false
  - Test: updateQuantity — increment updates totals
  - Test: updateQuantity — decrement to 0 removes item
  - Test: removeItem — removes and recalculates
  - Test: removeItem — last item from merchant removes merchant from grouping
  - Test: clear — resets all state
  - Test: subtotalByMerchant — correct per-merchant subtotals
  - Test: grandTotal — items total + delivery fee
  - Test: empty cart — grandTotal is 0, deliveryFee is 0

### Task 5 — Customer App: useCartValidation Hook (AC: 6, 9)
- [x] 5.1 Create `apps/customer/hooks/useCartValidation.ts`:
  - Uses TanStack Query `useMutation` (not useQuery — this is an on-demand action)
  - Calls `validateCart()` from `@hamama/api-client`
  - Gets `idToken` from Firebase auth
  - Gets `neighborhoodId` from `useLocationStore`
  - Maps cart items from `useCartStore` to `CartValidationRequest` format
  - Returns `{ validate, isValidating, validationResult, error }`

### Task 6 — Customer App: MultiShopCartSummary Component (AC: 1, 2, 3, 7, 10)
- [x] 6.1 Create `apps/customer/components/MultiShopCartSummary.tsx`:
  - **Props**: none — reads directly from `useCartStore`
  - **Structure (top to bottom per merchant group)**:
    1. Merchant section header: circular merchant photo (32dp) + merchant name (Tajawal_700Bold, `colors.text`)
    2. Item rows within group: product name + quantity controls (+/−) + line total
    3. Merchant subtotal row: "المجموع: X.XX ج.م" (Tajawal_500Medium, `colors.textSecondary`)
    4. Divider between merchant groups
  - **Quantity Controls**:
    - "+" button: calls `useCartStore.updateQuantity(productId, +1)` — min tap target 48dp
    - "−" button: calls `useCartStore.updateQuantity(productId, -1)` — if qty becomes 0, item removed
    - Current quantity displayed between buttons (Tajawal_700Bold)
  - **Delete button**: "حذف" text button on each item row — calls `useCartStore.removeItem(itemId)`
  - **Unavailable item highlighting**: accepts `unavailableProductIds: string[]` prop
    - Items in this list get red border + "هذا المنتج مش متاح دلوقتي" text (colors.error)
  - **Responsive**: wider padding and larger merchant photo on tablet (≥ 600dp)
  - **Accessibility**:
    - Merchant header: `accessibilityRole="header"`
    - Quantity buttons: `accessibilityLabel="زيادة الكمية"` / `"تقليل الكمية"`
    - Item total: `accessibilityLabel="السعر: X جنيه"`
    - All touch targets ≥ 48dp (NFR-05.3)
    - RTL layout throughout
  - **Styling**: `lightColors`, `spacing` from `@hamama/ui`, Tajawal font family
- [x] 6.2 Create `apps/customer/components/__tests__/MultiShopCartSummary.test.tsx`:
  - Test: renders merchant groups with headers
  - Test: shows item name, quantity, and line total
  - Test: shows merchant subtotals
  - Test: tapping "+" increments quantity
  - Test: tapping "−" decrements quantity
  - Test: tapping "−" on qty=1 removes item
  - Test: tapping "حذف" removes item
  - Test: removing last item from merchant removes entire section
  - Test: highlights unavailable items with red warning
  - Test: renders correctly with single merchant
  - Test: renders correctly with 3 merchants

### Task 7 — Customer App: Full Cart Screen Implementation (AC: 1–10)
- [x] 7.1 Replace `apps/customer/app/(home)/cart.tsx` shell with full implementation:
  - **Layout (top to bottom)**:
    1. Header: "السلة" (Tajawal_700Bold, 24sp) with optional back button
    2. `MultiShopCartSummary` component — scrollable section
    3. Delivery fee row: "التوصيل: X.XX ج.م" (always visible when cart has items)
    4. Sticky bottom bar: Grand total + "إتمام الطلب" button
  - **Empty state**: `EmptyStateScreen` with "السلة فاضية — ابدأ التسوق!" + CTA "تصفح المنتجات" → navigates to `/(home)/`
  - **Checkout flow**:
    - "إتمام الطلب" tap → calls `useCartValidation().validate()`
    - If valid → navigate to checkout screen (route: `/(home)/checkout` or deferred to Story 4.1)
    - If invalid → set `unavailableProductIds` state → `MultiShopCartSummary` highlights items
    - Loading state: button shows spinner during validation
  - **CartBadge**: NOT shown on cart screen itself (user is already here)
  - **Accessibility**:
    - Screen: `accessibilityRole="summary"`
    - Grand total: `accessibilityLiveRegion="polite"` (announces changes)
    - Checkout button: `accessibilityLabel="إتمام الطلب — المجموع X جنيه"`
    - All touch targets ≥ 48dp
  - **Styling**: `lightColors`, `spacing` from `@hamama/ui`, RTL throughout
- [x] 7.2 Create `apps/customer/app/(home)/__tests__/cart.test.tsx`:
  - Test: renders empty state when cart is empty
  - Test: renders MultiShopCartSummary when cart has items
  - Test: shows delivery fee and grand total
  - Test: tapping "إتمام الطلب" triggers cart validation
  - Test: shows unavailable item warnings after failed validation
  - Test: shows loading spinner during validation
  - Test: shows network error message on validation failure
  - Test: "تصفح المنتجات" navigates to home
  - Test: checkout button hidden when cart empty

### Task 8 — Update addItem Callers: Handle 3-Merchant Limit (AC: 4)
- [x] 8.1 Update add-to-cart logic in the following screens to handle `addItem()` returning `false`:
  - `apps/customer/app/(home)/index.tsx` (Home screen popular products)
  - `apps/customer/app/(home)/search.tsx` (Search results)
  - `apps/customer/app/(home)/category.tsx` (Category browsing)
  - When `addItem()` returns `false`:
    - Show toast: "السلة ممكن تشيل منتجات من ٣ محلات بس"
    - Use React Native `ToastAndroid` on Android / custom toast component
    - Do NOT add item — cart state unchanged
- [x] 8.2 Ensure existing add-to-cart micro-animation only fires on successful add (return `true`)

### Task 9 — Backend Unit Tests (AC: 6)
- [x] 9.1 Ensure all backend tests pass: `pnpm --filter api test`
- [x] 9.2 Cart validation service: 6 test cases (see Task 2.6)

### Task 10 — Customer App Unit Tests (AC: 1–10)
- [x] 10.1 Cart store: 11 test cases (see Task 4.2)
- [x] 10.2 MultiShopCartSummary component: 11 test cases (see Task 6.2)
- [x] 10.3 Cart screen integration: 9 test cases (see Task 7.2)

## Dev Notes

### Architecture Overview — Cart Management Data Flow

```
Customer App                                  Backend API                    PostgreSQL
     │                                             │                            │
     │  [Customer opens /(home)/cart]               │                            │
     │                                             │                            │
     │  1. Read items from Zustand cart.store.ts   │                            │
     │     (local state — no API call)             │                            │
     │     Items grouped by merchantId             │                            │
     │                                             │                            │
     │  2. Render MultiShopCartSummary             │                            │
     │     ├── Merchant A header + items           │                            │
     │     ├── Merchant A subtotal                 │                            │
     │     ├── Merchant B header + items           │                            │
     │     ├── Merchant B subtotal                 │                            │
     │     └── Unified delivery fee + grand total  │                            │
     │                                             │                            │
     │  3. Customer taps +/- on item               │                            │
     │     → useCartStore.updateQuantity()         │                            │
     │     → Zustand recalculates totals           │                            │
     │     → UI re-renders immediately             │                            │
     │                                             │                            │
     │  4. Customer taps "إتمام الطلب"              │                            │
     │     → POST /api/v1/cart/validate ──────────>│                            │
     │        { items: [...], neighborhoodId }     │── SELECT products          │
     │        Authorization: Bearer <ID token>     │   WHERE id IN (...)        │
     │                                             │   AND neighborhood_id = :n │
     │                                             │   JOIN merchants           │
     │                                             │   CHECK is_available       │
     │                                             │     AND m.is_active        │
     │<── { data: { valid, unavailableItems } } ───│<── result ────────────────│
     │                                             │                            │
     │  5a. valid=true → navigate to checkout      │                            │
     │  5b. valid=false → highlight unavailable    │                            │
     │      items in red, block checkout           │                            │
```

### Cart State Architecture — Zustand ONLY (Critical Rule)

```
┌──────────────────────────────────────────────────────────────────┐
│ Zustand Cart Store (cart.store.ts)                                │
│                                                                  │
│  State:                                                          │
│  ├── items: CartItem[]                                           │
│  ├── totalItems: number (computed)                               │
│  ├── merchantCount: number (computed)                            │
│  ├── subtotalByMerchant: Record<string, number> (computed)       │
│  ├── itemsTotal: number (computed)                               │
│  ├── deliveryFee: number (computed — DELIVERY_FEE_EGP or 0)     │
│  └── grandTotal: number (computed — itemsTotal + deliveryFee)    │
│                                                                  │
│  Actions:                                                        │
│  ├── addItem(item) → boolean (false if 4th merchant blocked)     │
│  ├── removeItem(itemId) → void                                   │
│  ├── updateQuantity(productId, delta) → void                     │
│  └── clear() → void                                              │
│                                                                  │
│  Persistence: AsyncStorage (key: 'hamama_cart')                  │
│  Max merchants: 3 (enforced in addItem)                          │
│  Delivery fee: DELIVERY_FEE_EGP constant (MVP = 15.00)          │
└──────────────────────────────────────────────────────────────────┘
```

**CRITICAL**: Cart state lives in Zustand ONLY — never in React Query. [Source: architecture.md — State Management Patterns]

### Database Schema (Existing — No Schema Changes Required)

```sql
-- products table (from Story 1.2 migration)
CREATE TABLE "products" (
  "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "merchant_id"     UUID NOT NULL REFERENCES merchants(id),
  "name"            VARCHAR(255) NOT NULL,
  "category"        VARCHAR(100) NOT NULL,
  "price"           DECIMAL(10,2) NOT NULL,
  "is_available"    BOOLEAN NOT NULL DEFAULT true,
  "neighborhood_id" UUID NOT NULL REFERENCES neighborhoods(id),
  "created_at"      TIMESTAMPTZ DEFAULT NOW(),
  "updated_at"      TIMESTAMPTZ DEFAULT NOW()
);

-- merchants table (relevant columns)
-- "id"       UUID PRIMARY KEY
-- "is_active" BOOLEAN NOT NULL DEFAULT false
-- "name"      VARCHAR(255) NOT NULL
-- "photo_url" VARCHAR(500)
```

**No new tables or columns required.** Cart validation reads existing `products` and `merchants` tables.

### Delivery Fee — MVP Constant

```typescript
// apps/customer/stores/cart.store.ts
export const DELIVERY_FEE_EGP = 15.00  // MVP flat rate — unified regardless of merchant count
```

FR-04.4 specifies a single unified delivery fee regardless of merchant count. At MVP, this is a hardcoded constant. Dynamic fee calculation (distance-based, surge pricing, etc.) is deferred to Epic 4/post-MVP.

The delivery fee is 0 when the cart is empty and `DELIVERY_FEE_EGP` when ≥1 item is present.

### MultiShopCartSummary — Visual Layout Reference

```
┌──────────────────────────────────────────────┐
│ 🟤 [photo] عم صابر — بقالة                    │  ← Merchant section header
│ ──────────────────────────────────────────── │
│  لبن كامل الدسم        −  2  +   ٣٠.٠٠ ج.م │  ← Item row: name + qty controls + total
│  جبنة بيضاء             −  1  +   ١٥.٠٠ ج.م │
│                       المجموع: ٤٥.٠٠ ج.م     │  ← Merchant subtotal
│──────────────────────────────────────────────│
│ 🟤 [photo] صيدلية النور                       │  ← Next merchant group
│ ──────────────────────────────────────────── │
│  بانادول أطفال           −  1  +   ٢٥.٠٠ ج.م │
│                       المجموع: ٢٥.٠٠ ج.م     │
│──────────────────────────────────────────────│
│ التوصيل: ١٥.٠٠ ج.م                           │  ← Unified delivery fee
├──────────────────────────────────────────────┤
│ ▌ الإجمالي: ٨٥.٠٠ ج.م    [إتمام الطلب]  ▐  │  ← Sticky bottom bar
└──────────────────────────────────────────────┘
```

### Existing Components to REUSE (Do NOT recreate)

| Component | File | Created In | Usage in This Story |
|---|---|---|---|
| `CartBadge` | `apps/customer/components/CartBadge.tsx` | Story 3.3 | NOT shown on cart screen (user is already on cart) |
| `EmptyStateScreen` | `apps/customer/components/EmptyStateScreen.tsx` | Story 3.3 | Empty cart variant |
| `ShopProductCard` | `apps/customer/components/ShopProductCard.tsx` | Story 3.3 | NOT used in cart — cart uses compact item rows |
| `useCartStore` | `apps/customer/stores/cart.store.ts` | Story 3.3 (stub) | **UPGRADE** from stub to full implementation |
| `useLocationStore` | `apps/customer/stores/location.store.ts` | Story 3.1 | Read `neighborhoodId` for cart validation |
| `lightColors`, `spacing` | `@hamama/ui` | Story 1.6 | Design tokens |
| `SkeletonPlaceholder` | `@hamama/ui` | Story 1.6 | NOT used in cart (no skeleton loading — cart is local state) |
| `CustomerGuard` | `backend/api/src/common/guards/customer.guard.ts` | Story 1.3 | Protect `/cart/validate` endpoint |
| `PRODUCT_KEYS` | `apps/customer/constants/query-keys.ts` | Story 3.3 | NOT used — cart validation uses `useMutation` not `useQuery` |

### CRITICAL: Do NOT Modify These Files (Owned by Other Stories)

- `apps/customer/components/ShopProductCard.tsx` — reuse as-is (Story 3.3)
- `apps/customer/components/EmptyStateScreen.tsx` — reuse as-is (Story 3.3)
- `apps/customer/components/CartBadge.tsx` — reuse as-is (Story 3.3)
- `apps/customer/components/CategoryChips.tsx` — not related (Story 3.3)
- `apps/customer/stores/location.store.ts` — read-only (Story 3.1)
- `apps/customer/hooks/useCategoryProducts.ts` — not related (Story 3.5)
- `apps/customer/hooks/useProductSearch.ts` — not related (Story 3.4)
- `apps/customer/constants/query-keys.ts` — read-only (no new keys needed for cart)

### Files Modified by Other Stories That Need Updates

- `apps/customer/app/(home)/index.tsx` — add 3-merchant limit toast on `addItem()` failure (Task 8)
- `apps/customer/app/(home)/search.tsx` — add 3-merchant limit toast on `addItem()` failure (Task 8)
- `apps/customer/app/(home)/category.tsx` — add 3-merchant limit toast on `addItem()` failure (Task 8)

**IMPORTANT**: Only modify the `onAddToCart` handler in these files — do NOT change any other logic.

### Project Structure Notes

**Files to CREATE:**

Shared Types:
- `packages/shared-types/src/cart.types.ts` — CartValidationRequest, CartValidationResponse

Backend:
- `backend/api/src/modules/cart/cart.module.ts`
- `backend/api/src/modules/cart/cart.controller.ts`
- `backend/api/src/modules/cart/cart.service.ts`
- `backend/api/src/modules/cart/dto/validate-cart.dto.ts`
- `backend/api/src/modules/cart/__tests__/cart.service.spec.ts`

Customer App (create):
- `apps/customer/components/MultiShopCartSummary.tsx`
- `apps/customer/components/__tests__/MultiShopCartSummary.test.tsx`
- `apps/customer/hooks/useCartValidation.ts`
- `apps/customer/stores/__tests__/cart.store.test.ts`
- `apps/customer/app/(home)/__tests__/cart.test.tsx`

**Files to MODIFY:**

Shared Types:
- `packages/shared-types/src/index.ts` — add cart types export

Customer App:
- `apps/customer/stores/cart.store.ts` — upgrade from stub to full (keep interface compatible)
- `apps/customer/app/(home)/cart.tsx` — full rewrite from shell
- `apps/customer/app/(home)/index.tsx` — handle addItem() returning false (toast)
- `apps/customer/app/(home)/search.tsx` — handle addItem() returning false (toast)
- `apps/customer/app/(home)/category.tsx` — handle addItem() returning false (toast)

API Client:
- `packages/api-client/src/index.ts` — add `validateCart()` function

Backend:
- `backend/api/src/app.module.ts` — register CartModule

### Dependencies Already Installed (from previous stories)
- `@tanstack/react-query` ^5.0.0 ✓ — for `useMutation` (cart validation)
- `zustand` ^5.0.0 ✓ — for cart store
- `@react-native-async-storage/async-storage` ✓ — for cart persistence
- `expo-router` v4 ✓ — for navigation
- `@hamama/ui` ✓ — design tokens
- `@hamama/shared-types` ✓ — extend with cart types
- `@hamama/api-client` ✓ — extend with validateCart
- `class-validator` + `class-transformer` ✓ — for DTO validation
- `firebase/auth` ✓ — for idToken

### No New Dependencies Required
All functionality uses existing packages. `SectionList`, `Animated`, `ToastAndroid` are React Native core.

### Key UX Requirements (from UX Specification)

- **MultiShopCartSummary (UX-DR9)**: Grouped by merchant; shop photo + name as section header; merchant subtotals; unified delivery fee always visible upfront — never hidden [Source: ux-design-specification.md § Component 6]
- **Cart-first is a behavior change**: Egyptian users conditioned by shop-first model (Talabat); cart grouping by merchant preserves shop identity within unified experience [Source: ux-design-specification.md § UX Principle 3]
- **ShopProductCard Compact variant**: Cart items use a compact row layout — NOT the full grid card used in search/browse [Source: ux-design-specification.md § UX-DR5]
- **Running total always visible**: Items + delivery fee in sticky bottom bar [Source: FR-03.7]
- **Single unified delivery fee**: Never per-merchant; shown upfront, not hidden until checkout [Source: FR-04.4, UX-DR9]
- **Immediate feedback**: Quantity changes update totals instantly (optimistic UI) — no loading states for local state changes [Source: ux-design-specification.md § Interaction Philosophy]
- **Touch targets**: All +/−/delete buttons ≥ 48dp (NFR-05.3)
- **RTL layout**: Tajawal font, Arabic text throughout (NFR-05.1, NFR-05.4)
- **Skeleton vs Spinner**: Cart screen uses NO skeletons (data is local Zustand). Only the checkout validation button uses a spinner (UX-DR21: spinners for point-action button loading)
- **Empty state with CTA**: Warm message + navigation to browse products (UX-DR15)

### Security Notes
- Cart validation endpoint protected by `CustomerGuard` — unauthenticated requests rejected
- All Prisma queries use parameterized input — SQL injection not possible
- `neighborhood_id` MUST be in cart validation query — prevents cross-zone data leakage
- Cart item quantities validated: `@IsInt()` + `@Min(1)` — prevents negative or zero quantities
- Product IDs validated as `@IsUUID()` — prevents injection via product ID field

### Performance Notes
- Cart screen renders from local Zustand state — **zero API calls on open** (instant render)
- Cart validation is a single batch query: `WHERE id IN (product_ids) AND neighborhood_id = :nId`
- Zustand `persist` middleware handles serialization/deserialization efficiently via AsyncStorage
- `SectionList` with `getItemLayout` for optimized rendering of grouped merchant items
- Quantity adjustment is pure Zustand state update — no API roundtrip, no debounce needed
- Max 3 merchants × ~10 items each = max ~30 items — no virtualization concern

### Deferred Work (Explicit Boundaries)
| Feature | Deferred To | Notes |
|---|---|---|
| Checkout flow (location + payment) | Story 4.1 | Cart navigates to checkout; checkout logic out of scope |
| Dynamic delivery fee | Epic 4+ | MVP uses flat rate `DELIVERY_FEE_EGP` constant |
| Cart item substitution suggestions | Future | When item unavailable, suggest alternatives |
| Swipe-to-delete gesture | Future | MVP uses tap "حذف" button; swipe gesture is nice-to-have |
| Cart item notes ("no onions") | Future | Not in MVP scope |
| Promo code input | Epic 4 | Coupon system handled in checkout, not cart |
| Cart sync to server | Future | Cart is local-only (Zustand); no server-side cart in MVP |
| Animated item removal | Future | Items disappear immediately on remove; animation polish later |

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 3.6: Multi-Merchant Cart Management]
- [Source: _bmad-output/planning-artifacts/architecture.md#State Management Patterns — Cart state Zustand ONLY]
- [Source: _bmad-output/planning-artifacts/architecture.md#Zustand Store Pattern]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#MultiShopCartSummary Component]
- [Source: _bmad-output/planning-artifacts/prd.md#Unified Multi-Merchant Cart (Cart-First UX)]
- [Source: _bmad-output/planning-artifacts/epics.md#FR-03.3 through FR-03.7]
- [Source: _bmad-output/planning-artifacts/architecture.md#Enforcement Rules — neighborhood_id in every query]

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6 (GitHub Copilot)

### Debug Log References

No blockers encountered.

### Completion Notes List

- Task 1: Created `cart.types.ts` with `CartValidationRequest` and `CartValidationResponse` types. Exported from shared-types index.
- Task 2: Created full backend CartModule — controller, service, DTO with class-validator decorators, module registration. Single batch Prisma query for validation (no N+1). 6 unit tests covering all scenarios.
- Task 3: Added `validateCart()` function to `@hamama/api-client` using `postAuthenticatedWithBody`.
- Task 4: Upgraded `cart.store.ts` from stub to full implementation with `updateQuantity`, `getItemsByMerchant`, computed fields (`subtotalByMerchant`, `itemsTotal`, `deliveryFee`, `grandTotal`), MAX_MERCHANTS=3 enforcement. 11 unit tests.
- Task 5: Created `useCartValidation` hook using TanStack Query `useMutation`.
- Task 6: Created `MultiShopCartSummary` component with SectionList, merchant grouping, quantity controls, delete buttons, unavailable item highlighting, tablet responsive. 11 tests.
- Task 7: Replaced cart.tsx shell with full implementation — empty state, checkout validation flow, sticky bottom bar, error handling. 9 tests.
- Task 8: Updated index.tsx, search.tsx, category.tsx to handle `addItem()` returning `false` with Arabic toast message. Added ToastAndroid/Alert.
- Task 9–10: All test files created as specified.

### File List

**Created:**
- `packages/shared-types/src/cart.types.ts`
- `backend/api/src/modules/cart/cart.module.ts`
- `backend/api/src/modules/cart/cart.controller.ts`
- `backend/api/src/modules/cart/cart.service.ts`
- `backend/api/src/modules/cart/dto/validate-cart.dto.ts`
- `backend/api/src/modules/cart/__tests__/cart.service.spec.ts`
- `apps/customer/components/MultiShopCartSummary.tsx`
- `apps/customer/components/__tests__/MultiShopCartSummary.test.tsx`
- `apps/customer/hooks/useCartValidation.ts`
- `apps/customer/stores/__tests__/cart.store.test.ts`
- `apps/customer/app/(home)/__tests__/cart.test.tsx`

**Modified:**
- `packages/shared-types/src/index.ts` — added cart types export
- `packages/api-client/src/index.ts` — added `validateCart()` function
- `backend/api/src/app.module.ts` — registered CartModule
- `apps/customer/stores/cart.store.ts` — upgraded from stub to full implementation
- `apps/customer/app/(home)/cart.tsx` — full rewrite from shell
- `apps/customer/app/(home)/index.tsx` — added addItem handler with 3-merchant limit toast
- `apps/customer/app/(home)/search.tsx` — addItem returns boolean, toast on false
- `apps/customer/app/(home)/category.tsx` — addItem returns boolean, toast on false

### Change Log

- **2026-04-14**: Story 3.6 full implementation — Multi-Merchant Cart Management. Backend cart validation endpoint, full Zustand cart store, MultiShopCartSummary component, cart screen, useCartValidation hook, 3-merchant limit enforcement across all screens. 37 unit tests total (6 backend + 11 store + 11 component + 9 screen).
