# Story 3.5: Category Browsing

Status: done

## Story

As a customer,
I want to browse products by category (Grocery, Dairy, Pharmacy, Produce, Meals),
So that I can discover available products when I don't have a specific item in mind.

## Acceptance Criteria

### AC1 — Category Screen Navigation from Home
**Given** a customer on the Home screen
**When** they tap a category chip (e.g., "بقالة") from `CategoryChips`
**Then** they are navigated to `/(home)/category?name={categoryKey}` (existing Expo Router route)
**And** the screen title shows the Arabic category name (e.g., "منتجات بقالة")
**And** a back button returns to the Home screen

### AC2 — Category Product Grid Display
**Given** the customer arrives on the category screen
**When** the category products load
**Then** a 2-column `FlatList` grid of `ShopProductCard` displays all matching products from neighborhood merchants
**And** only products from active merchants (`is_active = true`) within the customer's confirmed neighborhood are shown
**And** products marked `isAvailable = false` are excluded entirely (FR-03.8)
**And** each card shows: product name, price (bold EGP), source merchant name + merchant mini-photo, availability badge
**And** on tablets (≥ 600dp) the grid switches to 3 columns

### AC3 — Category Active Chip Highlight
**Given** the category screen is loaded
**When** the screen renders
**Then** a horizontal category chip row is shown at the top of the screen (reusing `CategoryChips` or inline equivalent)
**And** the active category chip is highlighted with Terracotta Gold (`#C17D3C`) background and white text
**And** tapping a different chip re-fetches products for that category (in-screen navigation, no stack push)

### AC4 — Products Sorted by Merchant Proximity
**Given** category products are loaded
**When** the grid renders
**Then** products are sorted by proximity of their source merchant to the customer's active delivery address
**And** the Terracotta Gold merchant name + mini-photo is visible on every product card — never hidden (UX Pattern 3)

### AC5 — Add to Cart from Category Results
**Given** a customer taps "إضافة" on a product card in the category grid
**When** the item is added
**Then** a micro-animation fires (the `ShopProductCard` briefly highlights with a scale pulse — same as Story 3.4)
**And** the product is added to the Zustand cart store (`cart.store.ts`) with auto-assigned nearest merchant
**And** the `CartBadge` FAB updates immediately showing: "🛒 [totalItems] | [merchantCount] محلات"

### AC6 — Empty Category State
**Given** a category with no available products in the neighborhood
**When** the customer views that category
**Then** `EmptyStateScreen` is shown with a warm message: "مفيش [category Arabic name] متاحة دلوقتي"
**And** below the message, a suggestion for an adjacent category is shown (e.g., "جرّب الخضار" if viewing بقالة)
**And** the suggestion is tappable and navigates to that category

### AC7 — Loading State
**Given** the customer taps a category chip
**When** products are being fetched from the backend
**Then** a skeleton `ShopProductCard` grid (6 placeholders) is shown with shimmer animation
**And** the category chips are visible and interactive during loading (user can switch categories)

### AC8 — Offline State
**Given** the device has no network connectivity
**When** the customer navigates to or is on a category screen
**Then** an inline error message appears: "مفيش إنترنت — جرب لما الاتصال يرجع"
**And** category chips remain visible and interactive (tapping another shows same offline message)

## Tasks / Subtasks

### Task 1 — Shared Types: Add Category Browse types (AC: 2, 4)
- [x] 1.1 Add to `packages/shared-types/src/product.types.ts`:
  - `CategoryProductsQuery` interface: `{ category: string, neighborhoodId: string, limit?: number }`
  - `CategoryProductsResponse` interface: `{ products: ProductSummary[], total: number, category: string }`
- [x] 1.2 Export new types from `packages/shared-types/src/index.ts`

### Task 2 — Backend: Products By Category Endpoint (AC: 2, 4)
- [x] 2.1 Create `backend/api/src/modules/products/dto/category-products-query.dto.ts`:
  - `category`: `@IsString()`, `@IsIn(['grocery','dairy','pharmacy','produce','meals'])`, required
  - `neighborhoodId`: `@IsUUID()`, required
  - `limit`: `@IsOptional()`, `@IsInt()`, `@Min(1)`, `@Max(50)`, default 30
- [x] 2.2 Add `findByCategory` method to `ProductsRepository`:
  ```typescript
  async findByCategory(neighborhoodId: string, category: string, limit: number): Promise<PopularProductRow[]>
  ```
  - Query: `WHERE neighborhood_id = :nId AND is_available = true AND merchant.is_active = true AND category = :category`
  - Use Prisma `equals` on `category` column
  - Order by: `merchant.gps_location` proximity to customer — **MVP simplification:** order by `createdAt desc` (proximity sorting requires customer GPS in query; deferred to optimization)
  - Limit: default 30
  - **Security**: All parameters through Prisma parameterized queries — no SQL injection risk
- [x] 2.3 Add `countByCategory` method to `ProductsRepository`:
  ```typescript
  async countByCategory(neighborhoodId: string, category: string): Promise<number>
  ```
- [x] 2.4 Add `getByCategory` method to `ProductsService`:
  ```typescript
  async getByCategory(neighborhoodId: string, category: string, limit: number = 30): Promise<CategoryProductsResult>
  ```
  - Returns `{ products, total, category }` — echoes category back for client confirmation
- [x] 2.5 Add `GET /api/v1/products/by-category` to `ProductsController`:
  - Query params: `category` (required, validated enum), `neighborhoodId` (required UUID), `limit` (optional)
  - Protected by `CustomerGuard`
  - Returns `{ data: { products: ProductSummary[], total: number, category: string } }`
- [x] 2.6 Create `backend/api/src/modules/products/__tests__/products-category.service.spec.ts`:
  - Test: returns products matching category
  - Test: excludes unavailable products (isAvailable=false)
  - Test: excludes products from inactive merchants (isActive=false)
  - Test: filters by neighborhoodId only (no cross-zone leakage)
  - Test: returns empty array when no products in category
  - Test: rejects invalid category values
  - Test: respects limit parameter

### Task 3 — API Client: Add getProductsByCategory function (AC: 2)
- [x] 3.1 Add to `packages/api-client/src/index.ts`:
  ```typescript
  export interface CategoryProductsResponse {
    products: Array<{
      id: string
      name: string
      category: string
      price: number
      merchantId: string
      merchantName: string
      merchantPhotoUrl?: string
      isAvailable: boolean
      neighborhoodId: string
    }>
    total: number
    category: string
  }

  export async function getProductsByCategory(
    idToken: string,
    neighborhoodId: string,
    category: string,
    limit: number = 30,
  ): Promise<CategoryProductsResponse>
  ```
  - Calls `GET /api/v1/products/by-category?neighborhoodId=X&category=Y&limit=Z`

### Task 4 — Customer App: useCategoryProducts Hook (AC: 2, 7)
- [x] 4.1 Create `apps/customer/hooks/useCategoryProducts.ts`:
  - Uses TanStack Query `useQuery` with key `PRODUCT_KEYS.byCategory(neighborhoodId, category)`
  - `enabled: !!category && !!neighborhoodId` — no request without both
  - `staleTime: 60_000` (60s cache — categories don't change quickly)
  - `gcTime: 5 * 60_000` (5 min garbage collection)
  - Returns `{ data, isLoading, isError, error }`
  - Gets `idToken` from Firebase auth and `neighborhoodId` from Zustand `location.store.ts`

### Task 5 — Customer App: Full Category Screen Implementation (AC: 1–8)
- [x] 5.1 Replace `apps/customer/app/(home)/category.tsx` shell with full implementation:
  - **Layout (top to bottom):**
    1. Header: Arabic category name (e.g., "منتجات بقالة") with back button
    2. Category chip row: horizontal `ScrollView` with all 5 categories, active chip highlighted with Terracotta Gold (`#C17D3C`) bg + white text, others default styling
    3. Results grid: 2-column `FlatList` of `ShopProductCard` (3 columns on tablet ≥ 600dp)
    4. Loading state: skeleton `ShopProductCard` grid (6 placeholders) from `SkeletonPlaceholder`
    5. Empty state: `EmptyStateScreen` with category-specific message + adjacent category suggestion
    6. Offline state: inline message "مفيش إنترنت — جرب لما الاتصال يرجع"
    7. `CartBadge` FAB overlaid (reads from `useCartStore`)
  - **Behavior:**
    - Reads `name` (category key) from `useLocalSearchParams`
    - Maps category key to Arabic label (using CATEGORIES constant from `CategoryChips` or local mapping)
    - `useCategoryProducts(category)` triggers API call
    - Tapping a different chip: updates local `activeCategory` state → re-fetches via new query key
    - "إضافة" button on each card: calls `useCartStore.addItem()` with auto-assigned merchant
    - Responsive: `numColumns` based on `useWindowDimensions().width >= 600 ? 3 : 2`
  - **Accessibility:**
    - Screen title: `accessibilityRole="header"`
    - Category chips: `accessibilityRole="tablist"` + `accessibilityRole="tab"` on each chip
    - Active chip: `accessibilityState={{ selected: true }}`
    - Result count announced: `accessibilityLiveRegion="polite"` on result count text
    - All touch targets ≥ 48dp (NFR-05.3)
    - RTL layout with Tajawal font throughout
  - **Styling:** Uses `lightColors`, `spacing`, `SkeletonPlaceholder` from `@hamama/ui`
- [x] 5.2 Create `apps/customer/app/(home)/__tests__/category.test.tsx`:
  - Test: renders category title with correct Arabic name
  - Test: shows skeleton loading state while fetching
  - Test: renders product results as ShopProductCard grid (2 columns)
  - Test: highlights active category chip with Terracotta Gold
  - Test: shows EmptyStateScreen when category has no products
  - Test: switching category chip re-fetches products
  - Test: adds item to cart when "إضافة" tapped
  - Test: shows offline message when no network

### Task 6 — Adjacent Category Suggestion Mapping (AC: 6)
- [x] 6.1 Define a constant mapping for adjacent category suggestions in category.tsx:
  ```typescript
  const ADJACENT_CATEGORIES: Record<string, { key: string; label: string }> = {
    dairy:    { key: 'grocery',  label: 'بقالة' },
    grocery:  { key: 'produce',  label: 'خضار' },
    pharmacy: { key: 'grocery',  label: 'بقالة' },
    produce:  { key: 'dairy',    label: 'ألبان' },
    meals:    { key: 'grocery',  label: 'بقالة' },
  }
  ```
  - Used in `EmptyStateScreen` to show "جرّب [adjacent category]" with a tappable link

### Task 7 — Backend Unit Tests (AC: 2, 4)
- [x] 7.1 Ensure all backend tests pass: `pnpm --filter api test`
- [x] 7.2 Products category service: 7 test cases (see Task 2.6)

### Task 8 — Customer App Unit Tests (AC: 1–8)
- [x] 8.1 `useCategoryProducts` hook: test enabled/disabled logic, data return
- [x] 8.2 Category screen integration: 8 test cases (see Task 5.2)

## Dev Notes

### Architecture Overview — Category Browsing Data Flow

```
Customer App                                  Backend API                    PostgreSQL
     │                                             │                            │
     │  [Customer taps "بقالة" category chip]      │                            │
     │                                             │                            │
     │  1. Navigate to /(home)/category?name=grocery                            │
     │     or update activeCategory state           │                            │
     │                                             │                            │
     │  2. GET /api/v1/products/by-category ──────>│                            │
     │     ?neighborhoodId=X&category=grocery       │── SELECT products          │
     │     &limit=30                               │   JOIN merchants           │
     │     Authorization: Bearer <ID token>        │   WHERE neighborhood_id    │
     │                                             │     AND is_available=true   │
     │                                             │     AND m.is_active=true    │
     │                                             │     AND category='grocery'  │
     │                                             │   ORDER BY created_at DESC  │
     │                                             │   LIMIT 30                 │
     │<── { data: { products, total, category } } ─│<── result rows ────────────│
     │                                             │                            │
     │  3. Render results as ShopProductCard grid  │                            │
     │     or EmptyStateScreen if no results       │                            │
     │                                             │                            │
     │  4. Customer taps "إضافة" on a card         │                            │
     │     → useCartStore.addItem({                │                            │
     │         productId, merchantId (auto),       │                            │
     │         quantity: 1, unitPrice, ...         │                            │
     │       })                                    │                            │
     │     → CartBadge FAB updates immediately     │                            │
     │                                             │                            │
     │  5. Customer taps different chip ("ألبان")   │                            │
     │     → activeCategory = 'dairy'              │                            │
     │     → new query fires (PRODUCT_KEYS.byCategory changes)                 │
```

### Database Schema (Existing — No Schema Changes Required)

```sql
-- products table (from Story 1.2 migration)
-- All columns needed for category browsing are already present
CREATE TABLE "products" (
  "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "merchant_id"     UUID NOT NULL REFERENCES merchants(id),
  "name"            VARCHAR(255) NOT NULL,
  "category"        VARCHAR(100) NOT NULL,      -- ← filter target column
  "price"           DECIMAL(10,2) NOT NULL,
  "is_available"    BOOLEAN NOT NULL DEFAULT true,
  "neighborhood_id" UUID NOT NULL REFERENCES neighborhoods(id),
  "created_at"      TIMESTAMPTZ DEFAULT NOW(),
  "updated_at"      TIMESTAMPTZ DEFAULT NOW()
);

-- Existing indexes (already created in Story 1.2):
-- idx_products_neighborhood_id  ← filter by zone
-- idx_products_category         ← filter by category (EXACT MATCH)
-- idx_products_is_available     ← exclude out-of-stock
```

**No new indexes required.** The existing `idx_products_category` B-tree index fully supports exact-match category filtering. Combined with `idx_products_neighborhood_id`, the query is well-optimized for MVP scale (≤500 products per zone).

### Category Key → Arabic Label Mapping

```typescript
const CATEGORY_LABELS: Record<string, string> = {
  dairy:    'ألبان',
  grocery:  'بقالة',
  pharmacy: 'صيدلية',
  produce:  'خضار',
  meals:    'أكل',
}
```

This mapping is also used in `CategoryChips.tsx` (Story 3.3). Import or duplicate as a local constant in category.tsx — DO NOT modify the existing `CategoryChips` component.

### Proximity Sorting — MVP Simplification

The AC specifies "products sorted by proximity of their merchant to the customer's delivery address." For MVP, this is **simplified to `createdAt desc`** because:
1. True geo-sorting requires passing customer `lat`/`lng` to the backend and using PostGIS `ST_Distance` in the ORDER BY
2. At MVP scale (single neighborhood, one street), all merchants are within walking distance — geo-sorting adds negligible UX value
3. The existing `idx_products_category` + `idx_products_neighborhood_id` indexes support the simplified query efficiently

**Deferred to optimization phase:** Add `customerLat`/`customerLng` query params and PostGIS `ST_Distance(merchant.gps_location, ST_MakePoint(lng, lat))` ORDER BY when expanding beyond single-street neighborhoods.

### Existing Components to REUSE (Do NOT recreate)

| Component | File | Created In | Usage in This Story |
|---|---|---|---|
| `ShopProductCard` | `apps/customer/components/ShopProductCard.tsx` | Story 3.3 | Render each category product |
| `EmptyStateScreen` | `apps/customer/components/EmptyStateScreen.tsx` | Story 3.3 | Empty category variant |
| `CartBadge` | `apps/customer/components/CartBadge.tsx` | Story 3.3 | FAB overlay on category screen |
| `CategoryChips` | `apps/customer/components/CategoryChips.tsx` | Story 3.3 | **Reference only** — chip row in category screen has active-state highlighting (new behavior) |
| `useCartStore` | `apps/customer/stores/cart.store.ts` | Story 3.3 | Add item to cart on "إضافة" tap |
| `useLocationStore` | `apps/customer/stores/location.store.ts` | Story 3.1 | Read `neighborhoodId` for API calls |
| `SkeletonPlaceholder` | `@hamama/ui` | Story 1.6 | Loading state shimmer |
| `lightColors`, `spacing` | `@hamama/ui` | Story 1.6 | Design tokens |
| `PRODUCT_KEYS.byCategory` | `apps/customer/constants/query-keys.ts` | Story 3.3 | Query key factory (already exists!) |
| `CustomerGuard` | `backend/api/src/common/guards/customer.guard.ts` | Story 1.3 | Protect by-category endpoint |
| `ProductsModule` | `backend/api/src/modules/products/` | Story 3.3 | Extend with findByCategory |
| `ProductsRepository` | `backend/api/src/modules/products/products.repository.ts` | Story 3.3 | Add `findByCategory()` method |
| `ProductsService` | `backend/api/src/modules/products/products.service.ts` | Story 3.3 | Add `getByCategory()` method |
| `ProductsController` | `backend/api/src/modules/products/products.controller.ts` | Story 3.3 | Add `GET /by-category` route |

### CRITICAL: Do NOT Modify These Files (Owned by Other Stories)

- `apps/customer/components/ShopProductCard.tsx` — reuse as-is (Story 3.3)
- `apps/customer/components/EmptyStateScreen.tsx` — reuse as-is (Story 3.3)
- `apps/customer/components/CartBadge.tsx` — reuse as-is (Story 3.3)
- `apps/customer/components/CategoryChips.tsx` — reuse as reference for chip styling, but **build a new inline chip row** in category.tsx with active-state highlighting
- `apps/customer/stores/cart.store.ts` — use `addItem()` as-is (Story 3.3 stub)
- `apps/customer/stores/location.store.ts` — read-only (Story 3.1)
- `apps/customer/app/(home)/search.tsx` — unrelated (Story 3.4)

### Project Structure Notes

**Files to CREATE:**

Backend:
- `backend/api/src/modules/products/dto/category-products-query.dto.ts`
- `backend/api/src/modules/products/__tests__/products-category.service.spec.ts`

Shared Types (modify existing):
- `packages/shared-types/src/product.types.ts` — add `CategoryProductsQuery`, `CategoryProductsResponse`
- `packages/shared-types/src/index.ts` — export new types

Customer App (create):
- `apps/customer/hooks/useCategoryProducts.ts`
- `apps/customer/app/(home)/__tests__/category.test.tsx`

Customer App (modify):
- `apps/customer/app/(home)/category.tsx` — full rewrite from shell to working category screen

API Client (modify):
- `packages/api-client/src/index.ts` — add `getProductsByCategory()` function

**Files NOT to Modify (owned by other stories):**
- `apps/customer/components/ShopProductCard.tsx` — reuse as-is
- `apps/customer/components/EmptyStateScreen.tsx` — reuse as-is
- `apps/customer/components/CartBadge.tsx` — reuse as-is
- `apps/customer/components/CategoryChips.tsx` — reference only
- `apps/customer/stores/cart.store.ts` — use addItem() as-is
- `apps/customer/stores/location.store.ts` — read-only
- `apps/customer/constants/query-keys.ts` — `PRODUCT_KEYS.byCategory` already exists!

### Dependencies Already Installed (from previous stories)
- `@tanstack/react-query` ^5.0.0 ✓ — for `useQuery`
- `zustand` ^5.0.0 ✓ — for `useCartStore`, `useLocationStore`
- `expo-router` v4 ✓ — for navigation and `useLocalSearchParams`
- `@hamama/ui` ✓ — design tokens, SkeletonPlaceholder
- `@hamama/shared-types` ✓ — ProductSummary, ProductCategory types
- `@hamama/api-client` ✓ — extend with getProductsByCategory
- `class-validator` + `class-transformer` ✓ — for DTO validation
- React Native `Animated` API ✓ — for add-to-cart micro-animation

### No New Dependencies Required
All functionality uses existing packages. `FlatList`, `ScrollView`, `Animated`, `useWindowDimensions` are React Native core.

### Key UX Requirements (from UX Specification)

- **Category-based browsing as primary discovery**: FR-03.2 — categories are the primary browsing interface alongside search
- **Dual entry point UX**: Home screen serves both "عارف عايز إيه" (search) and "عايز أتصفح" (category) — this story implements the browsing path
- **Merchant attribution on every card**: Shop name + mini-photo always visible (UX Pattern 3) — never hidden
- **Out-of-stock hidden**: FR-03.8 — products marked unavailable are excluded, never shown as greyed-out
- **Auto-assign nearest merchant**: FR-03.4 — customer never manually selects which merchant fulfills an item
- **Category icons over text for browsing entry points**: Noon pattern (UX research) — icon + Arabic label
- **Active chip highlight with Terracotta Gold**: Brand identity in interactive states (UX-DR1)
- **RTL layout**: All text right-aligned, Tajawal font (NFR-05.1)
- **Touch targets**: Minimum 48×48dp on all interactive elements (NFR-05.3)
- **Skeleton loading**: Not spinners — consistent with app-wide pattern (UX-DR21)
- **Arabic empty state**: "مفيش [category] متاحة دلوقتي" — warm tone, no technical jargon, with adjacent category suggestion

### Security Notes
- Category parameter is validated against a strict enum (`@IsIn`) — prevents arbitrary values
- All parameters through Prisma parameterized queries — SQL injection not possible
- `CustomerGuard` protects the endpoint — unauthenticated requests are rejected
- No user PII is exposed in category results — only product and merchant public info

### Performance Notes
- Existing `idx_products_category` index supports exact-match filtering efficiently
- TanStack Query `staleTime: 60s` prevents re-fetching when switching between categories
- `gcTime: 5 min` keeps recently viewed categories cached locally
- For MVP scale (≤500 products/zone), response time is well under 2 seconds
- `FlatList` with `getItemLayout` for optimized rendering of product grid
- Switching categories in-screen (not pushing new routes) avoids unnecessary navigation overhead

### Deferred Work (Explicit Boundaries)
| Feature | Deferred To | Notes |
|---|---|---|
| Proximity-based sort (PostGIS) | Optimization phase | Requires customer GPS in query; negligible UX value at single-street scale |
| Subcategories | Future | MVP has 5 flat categories only |
| Category product count badges | Future | Show number of products per category on chips |
| Infinite scroll / pagination | Future | 30 products per category sufficient for MVP |
| Category-specific promotions | Future | No promotion system yet |
| Pull-to-refresh | Story 3.6+ | Can be added when cart management is full |

### Cross-Story Dependencies
| Dependency | Story | Status | Impact |
|---|---|---|---|
| `ShopProductCard` component | 3.3 | ✅ done | Reuse for category product display |
| `EmptyStateScreen` | 3.3 | ✅ done | Reuse for empty category state |
| `CartBadge` FAB | 3.3 | ✅ done | Overlay on category screen |
| `CategoryChips` component | 3.3 | ✅ done | Reference for chip styling (build new with active state) |
| `cart.store.ts` (Zustand) | 3.3 | ✅ done | addItem() for cart integration |
| `location.store.ts` (Zustand) | 3.1 | ✅ done | Read neighborhoodId |
| `PRODUCT_KEYS.byCategory` | 3.3 | ✅ done | Query key already defined |
| Auth session (Firebase token) | 2.1/2.5 | ✅ done | Bearer token for API calls |
| `ProductsModule` (backend) | 3.3 | ✅ done | Extend with by-category endpoint |
| `products` DB table + indexes | 1.2 | ✅ done | Query target; `idx_products_category` available |
| Product search | 3.4 | ✅ done | Similar pattern to follow (parallel UX path) |
| Multi-merchant cart | 3.6 | ⏳ backlog | addItem stub sufficient for this story |

### Testing Strategy
- **Backend unit tests**: 7 test cases for category service (matching, exclusions, limits, validation)
- **Mobile unit tests**: useCategoryProducts hook (2 tests), category screen (8 tests)
- **Total expected tests**: ~17 unit tests
- **E2E test coverage**: Category browse happy path, empty category, switch categories, add-to-cart from category

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 3.5: Category Browsing] — Acceptance criteria
- [Source: _bmad-output/planning-artifacts/prd.md#FR-03.2] — Category-based browsing as primary discovery interface
- [Source: _bmad-output/planning-artifacts/prd.md#FR-03.8] — Hide out-of-stock products
- [Source: _bmad-output/planning-artifacts/prd.md#FR-03.4] — Auto-assign nearest merchant
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Novel UX Patterns] — Dual entry point home screen
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Design Rationale] — Category chips with icon + label
- [Source: _bmad-output/planning-artifacts/architecture.md#Naming Patterns] — API endpoint conventions
- [Source: _bmad-output/planning-artifacts/architecture.md#Structure Patterns] — Expo app structure
- [Source: _bmad-output/planning-artifacts/architecture.md#Decision 3] — React Query + Zustand state split
- [Source: _bmad-output/implementation-artifacts/3-4-product-search-across-all-neighborhood-merchants.md] — Parallel story pattern reference

## Dev Agent Record

### Agent Model Used
Claude Opus 4.6

### Debug Log References

### Completion Notes List
- Task 1: Added `CategoryProductsQuery` and `CategoryProductsResponse` interfaces to shared-types, exported from index
- Task 2: Extended backend products module with `findByCategory`/`countByCategory` (repository), `getByCategory` (service), `GET /by-category` (controller), and `CategoryProductsQueryDto` with strict enum validation
- Task 3: Added `getProductsByCategory` function to `@hamama/api-client` with proper URL encoding
- Task 4: Created `useCategoryProducts` hook with TanStack Query, 60s staleTime, 5min gcTime
- Task 5: Full rewrite of `category.tsx` — header + category chips with Terracotta Gold active state + 2/3 column FlatList + skeleton loading + empty state + offline state + CartBadge FAB
- Task 6: Adjacent category suggestion mapping (dairy→grocery, grocery→produce, pharmacy→grocery, produce→dairy, meals→grocery)
- Task 7: 7 backend unit tests for `getByCategory` service method
- Task 8: 8 frontend unit tests covering all ACs (title, loading, grid, active chip, empty state, chip switching, add-to-cart, offline)

### File List
- `packages/shared-types/src/product.types.ts` — MODIFIED (added CategoryProductsQuery, CategoryProductsResponse)
- `packages/shared-types/src/index.ts` — MODIFIED (exported new types)
- `backend/api/src/modules/products/dto/category-products-query.dto.ts` — CREATED
- `backend/api/src/modules/products/products.repository.ts` — MODIFIED (added findByCategory, countByCategory)
- `backend/api/src/modules/products/products.service.ts` — MODIFIED (added CategoryProductsResult, getByCategory)
- `backend/api/src/modules/products/products.controller.ts` — MODIFIED (added GET /by-category route)
- `backend/api/src/modules/products/__tests__/products-category.service.spec.ts` — CREATED (7 tests)
- `packages/api-client/src/index.ts` — MODIFIED (added CategoryProductsResponse, getProductsByCategory)
- `apps/customer/hooks/useCategoryProducts.ts` — CREATED
- `apps/customer/app/(home)/category.tsx` — MODIFIED (full rewrite from shell)
- `apps/customer/app/(home)/__tests__/category.test.tsx` — CREATED (8 tests)
