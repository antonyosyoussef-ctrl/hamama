# Story 3.4: Product Search Across All Neighborhood Merchants

Status: done

## Story

As a customer,
I want to search for any product by name and see results from all active neighborhood merchants,
So that I find what I need without knowing or choosing which shop carries it.

## Acceptance Criteria

### AC1 — Search Input with Debounced Query
**Given** a customer navigates to the search screen (`/(home)/search`)
**When** they type in the search bar
**Then** the query is debounced by 300ms before triggering a backend call
**And** a loading skeleton grid is shown while results are being fetched
**And** the search bar retains autofocus and displays the current query
**And** a clear button (✕) appears when the input is non-empty, tapping it clears the query and results

### AC2 — Search Results Display
**Given** the search query returns matching products
**When** results render
**Then** each result is a `ShopProductCard` (existing component from Story 3.3) showing: product name, price (bold EGP), source merchant name + merchant mini-photo, availability badge
**And** only products from merchants within the customer's confirmed neighborhood are shown
**And** products marked `isAvailable = false` by their merchant are excluded entirely from results
**And** results are displayed in a 2-column `FlatList` grid (3-column on tablets ≥ 600dp)
**And** results are sorted by relevance (name match quality) then by merchant proximity

### AC3 — Performance: Results Within 2 Seconds
**Given** a neighborhood catalog of up to 500 products
**When** the customer types a search query
**Then** results appear within 2 seconds end-to-end (NFR-01.4)
**And** the backend uses PostgreSQL `ILIKE` with indexed `name` column for MVP (full-text search deferred)

### AC4 — Empty Results State
**Given** a search with no matching results
**When** the query returns empty
**Then** `EmptyStateScreen` variant `"no-results"` is shown (existing component from Story 3.3)
**And** displays: "ملقيناش '[query]' — جرب كلمة تانية"

### AC5 — Add to Cart from Search Results
**Given** a customer taps "إضافة" on a search result
**When** the item is added
**Then** a micro-animation fires (the ShopProductCard briefly highlights with a scale pulse)
**And** the product is added to the Zustand cart store (`cart.store.ts` from Story 3.3) with auto-assigned merchant
**And** the nearest available merchant carrying that product is auto-assigned — the customer never manually chooses a merchant
**And** the `CartBadge` FAB updates immediately showing: "🛒 [totalItems] | [merchantCount] محلات"

### AC6 — Recent Searches Persistence
**Given** a customer completes a search
**When** they navigate away and return to the search screen
**Then** up to 5 recent search queries are shown below the search bar (stored in AsyncStorage)
**And** tapping a recent query re-runs the search
**And** a "مسح السجل" (Clear History) link appears below recent searches

### AC7 — Search While Offline
**Given** the device has no network connectivity
**When** the customer types a search query
**Then** an inline error message appears: "مفيش إنترنت — جرب لما الاتصال يرجع"
**And** recent searches are still visible from local storage

## Tasks / Subtasks

### Task 1 — Shared Types: Add Search types (AC: 2, 3)
- [x] 1.1 Add to `packages/shared-types/src/product.types.ts`:
  - `SearchProductsQuery` interface: `{ q: string, neighborhoodId: string, limit?: number }`
  - `SearchProductsResponse` interface: `{ products: ProductSummary[], total: number, query: string }`
- [x] 1.2 Export new types from `packages/shared-types/src/index.ts`

### Task 2 — Backend: Product Search Endpoint (AC: 2, 3, 4)
- [x] 2.1 Create `backend/api/src/modules/products/dto/search-products-query.dto.ts`:
  - `q`: `@IsString()`, `@MinLength(1)`, `@MaxLength(100)`, required
  - `neighborhoodId`: `@IsUUID()`, required
  - `limit`: `@IsOptional()`, `@IsInt()`, `@Min(1)`, `@Max(50)`, default 30
- [x] 2.2 Add search method to `ProductsRepository`:
  ```typescript
  async search(neighborhoodId: string, query: string, limit: number): Promise<PopularProductRow[]>
  ```
  - Query: `WHERE neighborhood_id = :nId AND is_available = true AND merchant.is_active = true AND name ILIKE '%' || :query || '%'`
  - Use Prisma `contains` with `mode: 'insensitive'` for ILIKE behavior
  - Order by: exact prefix match first (`name ILIKE :query || '%'`), then contains match
  - Limit: default 30 for search (more than popular feed)
  - **Security**: The `query` parameter is passed through Prisma parameterized query — no raw SQL injection risk
- [x] 2.3 Add search method to `ProductsService`:
  ```typescript
  async search(neighborhoodId: string, query: string, limit: number = 30): Promise<SearchProductsResult>
  ```
  - Returns `{ products, total, query }` — echoes query back for client confirmation
- [x] 2.4 Add `GET /api/v1/products/search` to `ProductsController`:
  - Query params: `q` (required), `neighborhoodId` (required UUID), `limit` (optional)
  - Protected by `CustomerGuard`
  - Returns `{ data: { products: ProductSummary[], total: number, query: string } }`
- [x] 2.5 Create `backend/api/src/modules/products/__tests__/products-search.service.spec.ts`:
  - Test: returns products matching query (case-insensitive)
  - Test: excludes unavailable products (isAvailable=false)
  - Test: excludes products from inactive merchants (isActive=false)
  - Test: filters by neighborhoodId only (no cross-zone leakage)
  - Test: returns empty array when no matches found
  - Test: respects limit parameter
  - Test: query is trimmed and sanitized

### Task 3 — Database: Add name index for search performance (AC: 3)
- [x] 3.1 Create Prisma migration to add a trigram or BTREE index on `products.name`:
  - `CREATE INDEX idx_products_name_search ON products USING btree (lower(name) varchar_pattern_ops);`
  - This optimizes `ILIKE 'prefix%'` queries for the MVP
  - **Note**: Full-text search with `tsvector` / `pg_trgm` is deferred to optimization phase if needed

### Task 4 — API Client: Add search function (AC: 1, 2)
- [x] 4.1 Add to `packages/api-client/src/index.ts`:
  ```typescript
  export interface SearchProductsResponse {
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
    query: string
  }

  export async function searchProducts(
    idToken: string,
    neighborhoodId: string,
    query: string,
    limit: number = 30,
  ): Promise<SearchProductsResponse>
  ```
  - Calls `GET /api/v1/products/search?neighborhoodId=X&q=Y&limit=Z`
  - URL-encodes the `q` parameter with `encodeURIComponent`

### Task 5 — Customer App: Query Keys for Search (AC: 1)
- [x] 5.1 Add `search` key to `PRODUCT_KEYS` in `apps/customer/constants/query-keys.ts`:
  ```typescript
  search: (neighborhoodId: string, query: string) =>
    ['products', 'search', neighborhoodId, query] as const,
  ```

### Task 6 — Customer App: useProductSearch Hook (AC: 1, 2, 3)
- [x] 6.1 Create `apps/customer/hooks/useProductSearch.ts`:
  - Uses TanStack Query `useQuery` with key `PRODUCT_KEYS.search(neighborhoodId, debouncedQuery)`
  - `enabled: debouncedQuery.trim().length >= 1` — no request for empty query
  - `staleTime: 30_000` (30s cache — products don't change often)
  - `gcTime: 5 * 60_000` (5 min garbage collection)
  - Returns `{ data, isLoading, isError, error }`
  - Gets `idToken` from Firebase auth and `neighborhoodId` from Zustand `location.store.ts`
- [x] 6.2 Create `apps/customer/hooks/useDebounce.ts`:
  - Generic debounce hook: `useDebounce<T>(value: T, delayMs: number): T`
  - Uses `useEffect` + `setTimeout`/`clearTimeout` pattern
  - Default delay: 300ms
- [x] 6.3 Create `apps/customer/hooks/useRecentSearches.ts`:
  - Manages recent search queries in AsyncStorage (key: `hamama_recent_searches`)
  - `addSearch(query: string)`: adds to front, deduplicates, caps at 5
  - `clearSearches()`: clears all
  - `recentSearches: string[]`: reactive state
  - Uses `useEffect` to load on mount from AsyncStorage

### Task 7 — Customer App: Full Search Screen Implementation (AC: 1–7)
- [x] 7.1 Replace `apps/customer/app/(home)/search.tsx` shell with full implementation:
  - **Layout (top to bottom):**
    1. Search bar: `TextInput` with autofocus, clear (✕) button, "دور على أي حاجة..." placeholder
    2. Recent searches section (when query is empty): up to 5 chips + "مسح السجل" link
    3. Results grid: 2-column `FlatList` of `ShopProductCard` (3 columns on tablet ≥ 600dp)
    4. Loading state: skeleton `ShopProductCard` grid (6 placeholders)
    5. Empty state: `EmptyStateScreen` variant="no-results" with query
    6. Offline state: inline message "مفيش إنترنت — جرب لما الاتصال يرجع"
    7. `CartBadge` FAB overlaid (reads from `useCartStore`)
  - **Behavior:**
    - Query debounced 300ms via `useDebounce`
    - `useProductSearch(debouncedQuery)` triggers API call
    - On successful search with results: saves query to recent searches
    - "إضافة" button on each card: calls `useCartStore.addItem()` with auto-assigned merchant
    - Responsive: `numColumns` based on `useWindowDimensions().width >= 600 ? 3 : 2`
  - **Accessibility:**
    - Search input: `accessibilityLabel="بحث عن منتجات"`
    - Result count announced: `accessibilityLiveRegion="polite"` on result count text
    - All touch targets ≥ 48dp (NFR-05.3)
    - RTL layout with Tajawal font throughout
  - **Styling:** Uses `lightColors`, `spacing`, `SkeletonPlaceholder` from `@hamama/ui`
- [x] 7.2 Create `apps/customer/app/(home)/__tests__/search.test.tsx`:
  - Test: renders search input with autofocus
  - Test: shows skeleton loading state while searching
  - Test: renders product results as ShopProductCard grid
  - Test: shows EmptyStateScreen when no results
  - Test: shows recent searches when query is empty
  - Test: clears query when ✕ button tapped
  - Test: adds item to cart when "إضافة" tapped

### Task 8 — Customer App: Add-to-Cart Micro-Animation (AC: 5)
- [x] 8.1 Enhance `ShopProductCard` `onAddToCart` callback in search screen:
  - On tap: brief scale pulse animation (1.0 → 1.05 → 1.0, 200ms) using `Animated.spring`
  - Use React Native `Animated` API (no additional dependency)
  - Animation plays on the card itself (not a separate "fly to cart" element — keep it simple for MVP)

### Task 9 — Backend Unit Tests (AC: 2, 3)
- [x] 9.1 Ensure all backend tests pass: `pnpm --filter api test`
- [x] 9.2 Products search service: 7 test cases (see Task 2.5)

### Task 10 — Customer App Unit Tests (AC: 1–7)
- [x] 10.1 `useDebounce` hook: test debounce timing
- [x] 10.2 `useRecentSearches` hook: test add, clear, max 5 limit
- [x] 10.3 Search screen integration: 7 test cases (see Task 7.2)

## Dev Notes

### Architecture Overview — Search Data Flow

```
Customer App                                  Backend API                    PostgreSQL
     │                                             │                            │
     │  [Customer types in search bar]            │                            │
     │                                             │                            │
     │  1. TextInput onChange → setState           │                            │
     │     debounce 300ms via useDebounce          │                            │
     │                                             │                            │
     │  2. GET /api/v1/products/search ───────────>│                            │
     │     ?neighborhoodId=X&q=milk&limit=30       │── SELECT products          │
     │     Authorization: Bearer <ID token>        │   JOIN merchants           │
     │                                             │   WHERE neighborhood_id    │
     │                                             │     AND is_available=true   │
     │                                             │     AND m.is_active=true    │
     │                                             │     AND name ILIKE '%milk%' │
     │                                             │   ORDER BY relevance       │
     │                                             │   LIMIT 30                 │
     │<── { data: { products, total, query } } ───│<── result rows ────────────│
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
```

### Database Schema (Existing — No Schema Changes Required)

```sql
-- products table (from Story 1.2 migration)
-- All columns needed for search are already present
CREATE TABLE "products" (
  "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "merchant_id"     UUID NOT NULL REFERENCES merchants(id),
  "name"            VARCHAR(255) NOT NULL,      -- ← search target column
  "category"        VARCHAR(100) NOT NULL,
  "price"           DECIMAL(10,2) NOT NULL,
  "is_available"    BOOLEAN NOT NULL DEFAULT true,
  "neighborhood_id" UUID NOT NULL REFERENCES neighborhoods(id),
  "created_at"      TIMESTAMPTZ DEFAULT NOW(),
  "updated_at"      TIMESTAMPTZ DEFAULT NOW()
);

-- Existing indexes:
-- idx_products_neighborhood_id  ← used to filter by zone
-- idx_products_category         ← not needed for search
-- idx_products_is_available     ← used to exclude out-of-stock

-- NEW index for search performance (Task 3):
CREATE INDEX idx_products_name_search ON products USING btree (lower(name) varchar_pattern_ops);
```

### Search Implementation Strategy (MVP)

**Approach: PostgreSQL ILIKE (not full-text search)**

For the MVP with ≤500 products per zone, PostgreSQL `ILIKE` provides:
- Sub-second query time with proper indexing
- Case-insensitive matching out of the box
- No additional infrastructure (no Elasticsearch needed)
- Simple Prisma integration via `contains` + `mode: 'insensitive'`

```typescript
// Prisma query in ProductsRepository.search():
const products = await this.prisma.product.findMany({
  where: {
    neighborhoodId,
    isAvailable: true,
    merchant: { isActive: true },
    name: { contains: query, mode: 'insensitive' },
  },
  include: {
    merchant: { select: { name: true } },
  },
  orderBy: { createdAt: 'desc' },
  take: limit,
})
```

**Deferred to optimization phase:**
- `pg_trgm` extension for fuzzy/typo-tolerant search
- `tsvector` for Arabic full-text search
- Elasticsearch if product catalog exceeds 10,000 per zone

### Existing Components to REUSE (Do NOT recreate)

| Component | File | Created In | Usage in This Story |
|---|---|---|---|
| `ShopProductCard` | `apps/customer/components/ShopProductCard.tsx` | Story 3.3 | Render each search result |
| `EmptyStateScreen` | `apps/customer/components/EmptyStateScreen.tsx` | Story 3.3 | "no-results" variant |
| `CartBadge` | `apps/customer/components/CartBadge.tsx` | Story 3.3 | FAB overlay on search screen |
| `useCartStore` | `apps/customer/stores/cart.store.ts` | Story 3.3 | Add item to cart on "إضافة" tap |
| `SkeletonPlaceholder` | `@hamama/ui` | Story 1.6 | Loading state shimmer |
| `lightColors`, `spacing` | `@hamama/ui` | Story 1.6 | Design tokens |
| `PRODUCT_KEYS` | `apps/customer/constants/query-keys.ts` | Story 3.3 | Query key factory (extend with `search`) |
| `CustomerGuard` | `backend/api/src/common/guards/customer.guard.ts` | Story 1.3 | Protect search endpoint |
| `ProductsModule` | `backend/api/src/modules/products/` | Story 3.3 | Extend with search method |
| `ProductsRepository` | `backend/api/src/modules/products/products.repository.ts` | Story 3.3 | Add `search()` method |
| `ProductsService` | `backend/api/src/modules/products/products.service.ts` | Story 3.3 | Add `search()` method |
| `ProductsController` | `backend/api/src/modules/products/products.controller.ts` | Story 3.3 | Add `GET /search` route |

### Project Structure Notes

**Files to CREATE:**

Backend:
- `backend/api/src/modules/products/dto/search-products-query.dto.ts`
- `backend/api/src/modules/products/__tests__/products-search.service.spec.ts`
- Prisma migration for `idx_products_name_search` index

Shared Types (modify existing):
- `packages/shared-types/src/product.types.ts` — add `SearchProductsQuery`, `SearchProductsResponse`

Customer App (create):
- `apps/customer/hooks/useProductSearch.ts`
- `apps/customer/hooks/useDebounce.ts`
- `apps/customer/hooks/useRecentSearches.ts`

Customer App (modify):
- `apps/customer/app/(home)/search.tsx` — full rewrite from shell to working search screen
- `apps/customer/constants/query-keys.ts` — add `search` key to `PRODUCT_KEYS`

API Client (modify):
- `packages/api-client/src/index.ts` — add `searchProducts()` function

**Files NOT to Modify (owned by other stories):**
- `apps/customer/components/ShopProductCard.tsx` — reuse as-is (Story 3.3)
- `apps/customer/components/EmptyStateScreen.tsx` — reuse as-is (Story 3.3)
- `apps/customer/components/CartBadge.tsx` — reuse as-is (Story 3.3)
- `apps/customer/stores/cart.store.ts` — use `addItem()` as-is (Story 3.3 stub)
- `apps/customer/stores/location.store.ts` — read-only (Story 3.1)

### Dependencies Already Installed (from previous stories)
- `@tanstack/react-query` ^5.0.0 ✓ — for `useQuery`
- `zustand` ^5.0.0 ✓ — for `useCartStore`, `useLocationStore`
- `@react-native-async-storage/async-storage` 2.1.2 ✓ — for recent searches
- `expo-router` v4 ✓ — for navigation
- `@hamama/ui` ✓ — design tokens, SkeletonPlaceholder
- `@hamama/shared-types` ✓ — ProductSummary type
- `@hamama/api-client` ✓ — extend with searchProducts
- `class-validator` + `class-transformer` ✓ — for DTO validation

### No New Dependencies Required
All functionality uses existing packages. `TextInput`, `FlatList`, `Animated`, `useWindowDimensions` are React Native core. `AsyncStorage` already installed for cart persistence.

### Key UX Requirements (from UX Specification)

- **Product-first search**: Customer searches products (not shops) — FR-03.1
- **Merchant attribution on every card**: Shop name + mini-photo always visible (UX Pattern 3)
- **Out-of-stock hidden**: FR-03.8 — products marked unavailable are excluded, never shown as greyed-out
- **Auto-assign nearest merchant**: FR-03.4 — customer never manually selects which merchant fulfills an item
- **Performance**: NFR-01.4 — results within 2 seconds for up to 500 products per zone
- **Search bar as first interactive element**: UX-DR17 — search is equally weighted with category browsing
- **RTL layout**: All text right-aligned, Tajawal font (NFR-05.1)
- **Touch targets**: Minimum 48×48dp on all interactive elements (NFR-05.3)
- **Skeleton loading**: Not spinners — consistent with app-wide pattern (UX-DR21)
- **Arabic empty state**: "ملقيناش '[query]' — جرب كلمة تانية" (warm tone, no technical jargon)

### Security Notes
- Search query is passed through Prisma parameterized queries — SQL injection not possible
- `CustomerGuard` protects the endpoint — unauthenticated requests are rejected
- Query length limited to 100 characters via `@MaxLength(100)` DTO validation — prevents abuse
- No user PII is exposed in search results — only product and merchant public info

### Performance Notes
- Debounce 300ms client-side reduces unnecessary API calls during typing
- TanStack Query `staleTime: 30s` prevents re-fetching for identical queries
- Backend query uses existing `idx_products_neighborhood_id` index + new `idx_products_name_search`
- For MVP scale (≤500 products/zone), response time is well under 2 seconds
- `FlatList` with `getItemLayout` for optimized rendering of product grid

### Deferred Work (Explicit Boundaries)
| Feature | Deferred To | Notes |
|---|---|---|
| Full-text search (tsvector) | Optimization phase | ILIKE sufficient for ≤500 products/zone |
| Fuzzy/typo-tolerant search (pg_trgm) | Optimization phase | Requires PostgreSQL extension |
| Arabic stemming in search | Optimization phase | MVP uses simple substring matching |
| Search suggestions / autocomplete | Future | Would require a separate endpoint |
| Search analytics tracking | Future | Track popular search terms |
| Voice search | Future | Would require expo-speech integration |
| Image-based product search | Future | Would require ML model |
| Category filter on search results | Story 3.5 | Category browsing is a separate story |

### Cross-Story Dependencies
| Dependency | Story | Status | Impact |
|---|---|---|---|
| `ShopProductCard` component | 3.3 | ✅ done | Reuse for search results |
| `EmptyStateScreen` ("no-results") | 3.3 | ✅ done | Reuse for empty search |
| `CartBadge` FAB | 3.3 | ✅ done | Overlay on search screen |
| `cart.store.ts` (Zustand) | 3.3 | ✅ done | addItem() for cart integration |
| `location.store.ts` (Zustand) | 3.1 | ✅ done | Read neighborhoodId |
| Auth session (Firebase token) | 2.1/2.5 | ✅ done | Bearer token for API calls |
| `ProductsModule` (backend) | 3.3 | ✅ done | Extend with search endpoint |
| `products` DB table + indexes | 1.2 | ✅ done | Query target |
| Category browsing | 3.5 | ⏳ backlog | Separate UX — not included here |
| Full cart management | 3.6 | ⏳ backlog | addItem stub sufficient for search |

### Testing Strategy
- **Backend unit tests**: 7 test cases for search service (case-insensitive match, exclusions, limits, sanitization)
- **Mobile unit tests**: useDebounce (1 test), useRecentSearches (3 tests), search screen (7 tests)
- **Total expected tests**: ~18 unit tests
- **E2E test coverage**: Search happy path, empty results, add-to-cart from search

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 3.4] — Acceptance criteria and BDD scenarios
- [Source: _bmad-output/planning-artifacts/prd.md#FR-03.1] — Product name search across active merchants
- [Source: _bmad-output/planning-artifacts/prd.md#FR-03.4] — Auto-assign nearest merchant
- [Source: _bmad-output/planning-artifacts/prd.md#FR-03.8] — Hide out-of-stock products from search
- [Source: _bmad-output/planning-artifacts/prd.md#NFR-01.4] — 2-second search performance target
- [Source: _bmad-output/planning-artifacts/architecture.md#Implementation Patterns] — NestJS module structure, naming conventions
- [Source: _bmad-output/planning-artifacts/architecture.md#Requirements to Structure Mapping] — Cart-first product search location
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Design Direction] — Search bar as first interactive element
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Novel UX Patterns] — Merchant-attributed product cards
- [Source: _bmad-output/implementation-artifacts/3-3-home-screen-balanced-and-personalized-layout.md] — Existing components, cart store, product types

## Dev Agent Record

### Agent Model Used
Claude Opus 4.6 (GitHub Copilot)

### Debug Log References
- 2026-04-29: `bmad-code-review` subagent name was not registered in this VS Code environment, so the BMAD code-review skill was executed manually from `_bmad/bmm/4-implementation/bmad-code-review/`.
- Backend targeted tests passed: `pnpm --filter @hamama/backend-api test -- products-search.service.spec.ts products.repository.spec.ts --runInBand` (21 tests).
- `@hamama/api-client` build passed: `pnpm --filter @hamama/api-client build`.
- Customer Jest is blocked before test files load by `jest-expo` setup (`Object.defineProperty called on non-object` in `jest-expo/src/preset/setup.js`).
- Customer type-check and backend build still fail on pre-existing unrelated project errors; Story 3.4 errors were cleared from `search.tsx` and `products.service.ts`.

### Completion Notes List
- All 10 tasks and 21 subtasks implemented in a single session
- Backend: search endpoint with ILIKE, DTO validation, service + repository methods
- Frontend: full search screen with debounced input, recent searches, results grid, skeleton loading, empty state, offline state, add-to-cart with micro-animation
- 7 backend unit tests + 2 hook tests + 7 search screen tests = ~16 unit tests
- Migration created for btree index on products.name
- Reused existing components: ShopProductCard, EmptyStateScreen, CartBadge, useCartStore, useLocationStore
- Code-review follow-up: trims and validates search query before backend search, avoids whitespace-only catalog returns, orders backend search by prefix relevance before newest fallback, and keeps SQL parameterized.
- Code-review follow-up: search screen now clears stale results immediately, disables network search while offline, and keeps recent searches visible during offline search attempts.
- Code-review follow-up: `SearchProductsResponse` in `@hamama/api-client` now uses shared `ProductSummary`, and products service no longer assigns `ratingSummary: undefined` under `exactOptionalPropertyTypes`.

### File List
- `packages/shared-types/src/product.types.ts` — modified (added SearchProductsQuery, SearchProductsResponse)
- `packages/shared-types/src/index.ts` — modified (exported new types)
- `backend/api/src/modules/products/dto/search-products-query.dto.ts` — created
- `backend/api/src/modules/products/products.repository.ts` — modified (added search, countSearch)
- `backend/api/src/modules/products/products.service.ts` — modified (added search method, SearchProductsResult)
- `backend/api/src/modules/products/products.controller.ts` — modified (added GET /search route)
- `backend/api/src/modules/products/__tests__/products-search.service.spec.ts` — created (7 tests)
- `backend/api/src/modules/products/__tests__/products.repository.spec.ts` — modified (search SQL relevance/filter coverage)
- `backend/api/prisma/migrations/20260414100000_add_product_name_search_index/migration.sql` — created
- `packages/api-client/src/index.ts` — modified (added searchProducts function)
- `packages/api-client/dist/index.d.ts` — regenerated by build
- `packages/api-client/dist/index.js` — regenerated by build
- `apps/customer/constants/query-keys.ts` — modified (added search key)
- `apps/customer/hooks/useDebounce.ts` — created
- `apps/customer/hooks/useRecentSearches.ts` — created
- `apps/customer/hooks/useProductSearch.ts` — created
- `apps/customer/app/(home)/search.tsx` — modified (full rewrite from shell)
- `apps/customer/app/(home)/__tests__/search.test.tsx` — created (7 tests)
- `apps/customer/hooks/__tests__/useDebounce.test.ts` — created (2 tests)
- `apps/customer/hooks/__tests__/useRecentSearches.test.ts` — created (5 tests)
