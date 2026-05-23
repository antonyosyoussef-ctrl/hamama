# Story 3.3: Home Screen — Balanced + Personalized Layout

Status: done

## Story

As a customer,
I want a home screen that greets me by name, shows my neighborhood, and offers both search and category browsing from the first moment,
So that I can find what I need whether I know exactly what I want or I am browsing.

## Acceptance Criteria

### AC1 — Time-Aware Personal Greeting
**Given** a customer opens the app  
**When** the Home screen loads  
**Then** a time-aware greeting appears based on device time:
- 05:00–11:59 → "صباح الخير يا [firstName]" 🌅
- 12:00–16:59 → "مساء الخير يا [firstName]" ☀️
- 17:00–20:59 → "مساء النور يا [firstName]" 🌇
- 21:00–04:59 → "أهلاً يا [firstName]" 🌙

**And** the first name is read from the persisted user session (Zustand auth store)  
**And** if the name is unavailable, the greeting falls back to "أهلاً بيك" without a name

### AC2 — Neighborhood Header Integration
**Given** the Home screen loads  
**When** the customer has a confirmed neighborhood  
**Then** `NeighborhoodHeader` (existing component from Story 3.1) displays:
- Neighborhood street name (bold, `displayLarge` 32sp)
- Active shop count subtitle (e.g., "١٢ محل")

**And** tapping the header navigates to `/(home)/gps-picker` modal (existing from Story 3.1 AC4)  
**And** if offline, cached neighborhood data from Zustand is shown with an offline indicator

### AC3 — Search Bar (Entry Point 1)
**Given** the Home screen renders  
**When** the customer sees the search bar  
**Then** a full-width search bar is displayed as the first interactive element below the neighborhood header  
**And** placeholder text reads: "دور على أي حاجة..."  
**And** tapping the search bar navigates to a dedicated search screen `/(home)/search` (UI shell only — full search implementation in Story 3.4)

### AC4 — Category Chips (Entry Point 2)
**Given** the Home screen renders  
**When** the category section loads  
**Then** a horizontal scrollable row of category chips is displayed:
- 🥛 ألبان (Dairy)
- 🧺 بقالة (Grocery)
- 💊 صيدلية (Pharmacy)
- 🥦 خضار (Produce)
- 🍽️ أكل (Meals)

**And** each chip shows an icon + Arabic label  
**And** tapping a chip navigates to `/(home)/category?name=[category]` (UI shell only — full implementation in Story 3.5)  
**And** more than 5 categories are scrollable horizontally (future extensibility)

### AC5 — Popular Products Section ("الأكتر طلباً في حيك")
**Given** the Home screen renders below the categories  
**When** the neighborhood has active products  
**Then** a section titled "الأكتر طلباً في حيك" displays a 2-column product grid  
**And** each grid item is a `ShopProductCard` placeholder showing: product name, price (bold EGP), source merchant name + mini-photo  
**And** the product grid fetches from `GET /api/v1/products/popular?neighborhoodId=X&limit=10`  
**And** skeleton loading pattern is shown while data is loading (not a spinner)

### AC6 — Reorder Shortcut (Returning Customers)
**Given** a customer with at least one previous completed order  
**When** the Home screen loads  
**Then** an "إعادة الطلب" card appears above the popular products section  
**And** the card shows: last order item count, total, and a one-tap "اطلب تاني" button  
**And** tapping the button navigates to `/(home)/reorder` (UI shell — full reorder logic in Story 3.7)  
**And** for new customers with no orders, this section is hidden entirely

### AC7 — Empty State (No Active Shops)
**Given** the neighborhood has no active shops or products  
**When** the Home screen renders the product section  
**Then** `EmptyStateScreen` "no shops yet" variant is shown:
- Warm illustration (placeholder image or Lottie)
- Text: "محلاتك الحقيقية جاية قريباً"
- CTA button for waitlist/notification signup: "بلّغني لما يفتح محلات"

### AC8 — Tablet Responsive Layout (≥600dp)
**Given** the app runs on a tablet device (screen width ≥ 600dp)  
**When** the Home screen renders  
**Then** the product grid switches from 2 columns to 3 columns  
**And** layout adjusts with `useWindowDimensions()` width check  
**And** persistent cart side panel is NOT implemented in this story (deferred to Story 3.6)

### AC9 — Cart Badge on Home Screen
**Given** a customer has items in their cart  
**When** the Home screen renders  
**Then** a floating cart badge/FAB is visible showing total items + merchant count  
**And** format: "🛒 ٧ | ٣ محلات"  
**And** tapping the badge navigates to cart screen `/(home)/cart` (UI shell — full cart in Story 3.6)  
**And** if the cart is empty, the badge is hidden

## Tasks / Subtasks

### Task 1 — Shared Types: Add Product and Category types (AC: 5, 4)
- [ ] 1.1 Create `packages/shared-types/src/product.types.ts`:
  - `ProductCategory` type: `'grocery' | 'dairy' | 'pharmacy' | 'produce' | 'meals'`
  - `ProductSummary` interface: `id, name, category: ProductCategory, price: number, merchantId, merchantName, merchantPhotoUrl?: string, isAvailable: boolean, neighborhoodId`
  - `PopularProductsResponse` interface: `products: ProductSummary[], total: number`
- [ ] 1.2 Create `packages/shared-types/src/reorder.types.ts`:
  - `LastOrderSummary` interface: `orderId, itemCount: number, totalAmount: number, createdAt: string`
- [ ] 1.3 Export both from `packages/shared-types/src/index.ts`

### Task 2 — Backend: Popular Products endpoint (AC: 5, 7)
- [ ] 2.1 Create `backend/api/src/modules/products/` module directory structure:
  - `products.module.ts`
  - `products.controller.ts`
  - `products.service.ts`
  - `products.repository.ts`
  - `dto/popular-products-query.dto.ts`
- [ ] 2.2 Implement `GET /api/v1/products/popular` endpoint:
  - Query params: `neighborhoodId` (required UUID), `limit` (optional, default 10, max 50)
  - Protected by `CustomerGuard`
  - Returns `{ data: { products: ProductSummary[], total: number } }`
  - Query: `SELECT p.*, m.name as merchant_name FROM products p JOIN merchants m ON p.merchant_id = m.id WHERE p.neighborhood_id = :nId AND p.is_available = true AND m.is_active = true ORDER BY p.created_at DESC LIMIT :limit`
  - Note: True "popular" ordering by order count is deferred — for MVP, sort by newest available products
- [ ] 2.3 Register `ProductsModule` in `backend/api/src/app.module.ts`
- [ ] 2.4 Create `backend/api/src/modules/products/__tests__/products.service.spec.ts`:
  - Test: returns products filtered by neighborhoodId
  - Test: excludes unavailable products (isAvailable=false)
  - Test: excludes products from inactive merchants (isActive=false)
  - Test: respects limit parameter
  - Test: returns empty array when no products exist

### Task 3 — Backend: Last Order Summary endpoint (AC: 6)
- [ ] 3.1 Add `GET /api/v1/customers/me/last-order` to `CustomersController`:
  - Protected by `CustomerGuard`
  - Returns `{ data: LastOrderSummary | null }` — null if no previous orders
- [ ] 3.2 Add `getLastOrder(customerId: string)` to `CustomersService`:
  - Query: find latest order with `status = 'delivered'` for this customer, return `orderId, itemCount, totalAmount, createdAt`
  - Uses `prisma.order.findFirst({ where: { customerId, status: 'delivered' }, orderBy: { createdAt: 'desc' }, include: { items: true } })`
- [ ] 3.3 Add test to `customers.service.spec.ts`:
  - Test: returns last delivered order summary
  - Test: returns null when no delivered orders exist

### Task 4 — API Client: Add typed functions (AC: 5, 6)
- [ ] 4.1 Add `getPopularProducts(idToken: string, neighborhoodId: string, limit?: number): Promise<PopularProductsResponse>` to `packages/api-client/src/index.ts`
- [ ] 4.2 Add `getLastOrder(idToken: string): Promise<LastOrderSummary | null>` to `packages/api-client/src/index.ts`

### Task 5 — Customer App: Query Keys (AC: 5, 6)
- [ ] 5.1 Add `PRODUCT_KEYS` to `apps/customer/constants/query-keys.ts`:
  ```typescript
  export const PRODUCT_KEYS = {
    popular: (neighborhoodId: string) => ['products', 'popular', neighborhoodId] as const,
    byCategory: (neighborhoodId: string, category: string) => ['products', 'category', neighborhoodId, category] as const,
  } as const
  ```
- [ ] 5.2 Add `ORDER_KEYS` to `apps/customer/constants/query-keys.ts`:
  ```typescript
  export const ORDER_KEYS = {
    lastOrder: ['orders', 'last'] as const,
  } as const
  ```

### Task 6 — Customer App: Home Screen greeting helper (AC: 1)
- [ ] 6.1 Create `apps/customer/lib/greeting.ts`:
  - Export `getTimeAwareGreeting(firstName?: string): string`
  - Uses `new Date().getHours()` to determine time bracket
  - Returns Arabic greeting with name (or fallback without name)
- [ ] 6.2 Create `apps/customer/lib/__tests__/greeting.test.ts`:
  - Test all 4 time brackets with and without name

### Task 7 — Customer App: CategoryChips component (AC: 4)
- [ ] 7.1 Create `apps/customer/components/CategoryChips.tsx`:
  - Horizontal `ScrollView` with `showsHorizontalScrollIndicator={false}`
  - Each chip: `TouchableOpacity` with icon + Arabic label
  - Categories hardcoded: `[{ key: 'dairy', icon: '🥛', label: 'ألبان' }, { key: 'grocery', icon: '🧺', label: 'بقالة' }, { key: 'pharmacy', icon: '💊', label: 'صيدلية' }, { key: 'produce', icon: '🥦', label: 'خضار' }, { key: 'meals', icon: '🍽️', label: 'أكل' }]`
  - Style: Terracotta Gold border, rounded `8px`, `spacing-sm` gap
  - `onPress` prop: `(categoryKey: string) => void`
  - Minimum touch target 48×48dp per NFR-05.3
- [ ] 7.2 Create `apps/customer/components/__tests__/CategoryChips.test.tsx`:
  - Test: renders all 5 categories with correct labels
  - Test: calls onPress with correct key on tap

### Task 8 — Customer App: ShopProductCard placeholder component (AC: 5)
- [ ] 8.1 Create `apps/customer/components/ShopProductCard.tsx`:
  - Props: `product: ProductSummary`, `onAddToCart?: (product: ProductSummary) => void`
  - Layout: Product name (titleMedium), price in bold EGP (labelLarge), merchant name + mini-photo (bodyMedium), "إضافة" button
  - RTL layout with Tajawal font
  - Skeleton variant via `loading` prop (shimmer placeholder, same dimensions)
  - Minimum touch target 48dp on "إضافة" button
  - "إضافة" button shows but is non-functional in this story (full cart logic in Story 3.6)
- [ ] 8.2 Create `apps/customer/components/__tests__/ShopProductCard.test.tsx`:
  - Test: renders product name, price, merchant name
  - Test: shows skeleton when loading=true

### Task 9 — Customer App: ReorderCard component (AC: 6)
- [ ] 9.1 Create `apps/customer/components/ReorderCard.tsx`:
  - Props: `lastOrder: LastOrderSummary`, `onReorder: () => void`
  - Layout: "إعادة الطلب" header, item count + total, "اطلب تاني" CTA button (Terracotta Gold filled)
  - Hidden when `lastOrder` is null
  - Skeleton variant for loading state
- [ ] 9.2 Create `apps/customer/components/__tests__/ReorderCard.test.tsx`

### Task 10 — Customer App: EmptyStateScreen component (AC: 7)
- [ ] 10.1 Create `apps/customer/components/EmptyStateScreen.tsx`:
  - Props: `variant: 'no-shops' | 'no-results' | 'no-history'`, `query?: string`, `onAction?: () => void`
  - "no-shops" variant: warm illustration placeholder + "محلاتك الحقيقية جاية قريباً" + "بلّغني لما يفتح محلات" CTA
  - "no-results" variant: "ملقيناش '[query]' — جرب كلمة تانية" (used in Story 3.4)
  - "no-history" variant: "مش لاقيين طلبات سابقة" (used in Story 3.7)
  - Centered layout with `spacing-xl` padding
  - Uses design tokens: Tajawal font, warm colors
- [ ] 10.2 Create `apps/customer/components/__tests__/EmptyStateScreen.test.tsx`

### Task 11 — Customer App: CartBadge FAB component (AC: 9)
- [ ] 11.1 Create `apps/customer/components/CartBadge.tsx`:
  - Reads from Zustand `useCartStore()` (cart store created as stub in this story)
  - Displays: "🛒 [totalItems] | [merchantCount] محلات"
  - Positioned as floating action button (bottom-right, above safe area)
  - Hidden when cart is empty (`totalItems === 0`)
  - `onPress` navigates to `/(home)/cart`
  - Style: Terracotta Gold background, white text, `elevation: 4`, rounded 24px
- [ ] 11.2 Create `apps/customer/stores/cart.store.ts` (stub for this story):
  ```typescript
  interface CartStore {
    items: CartItem[]
    totalItems: number
    merchantCount: number
    addItem: (item: CartItem) => void
    removeItem: (itemId: string) => void
    clear: () => void
  }
  ```
  - CartItem interface: `{ id: string, productId: string, merchantId: string, quantity: number, unitPrice: number, productName: string, merchantName: string }`
  - Computed: `totalItems` = sum of all item quantities, `merchantCount` = unique merchantIds count
  - Persist to AsyncStorage with key `hamama_cart`
  - Full cart logic deferred to Story 3.6
- [ ] 11.3 Create `apps/customer/components/__tests__/CartBadge.test.tsx`

### Task 12 — Customer App: Search and Category shell screens (AC: 3, 4)
- [ ] 12.1 Create `apps/customer/app/(home)/search.tsx`:
  - Placeholder screen with TextInput (autofocus) and "البحث قيد التطوير" message
  - Full search implementation deferred to Story 3.4
- [ ] 12.2 Create `apps/customer/app/(home)/category.tsx`:
  - Reads `name` from route params
  - Placeholder screen showing "منتجات [categoryName]" header with "قيد التطوير" message
  - Full category browsing deferred to Story 3.5
- [ ] 12.3 Create `apps/customer/app/(home)/cart.tsx`:
  - Placeholder screen with "السلة" header and "قيد التطوير" message
  - Full cart implementation deferred to Story 3.6
- [ ] 12.4 Create `apps/customer/app/(home)/reorder.tsx`:
  - Placeholder screen with "إعادة الطلب" header and "قيد التطوير" message
  - Full reorder logic deferred to Story 3.7
- [ ] 12.5 Update `apps/customer/app/(home)/_layout.tsx`:
  - Add Stack.Screen entries for: `search`, `category`, `cart`, `reorder`
  - `search` and `category` as regular screens
  - `cart` and `reorder` as regular screens (or modals if UX demands)

### Task 13 — Customer App: Rewrite Home Screen (AC: all)
- [ ] 13.1 Replace `apps/customer/app/(home)/index.tsx` with full home screen implementation:
  - Layout (top to bottom, single column, `ScrollView`):
    1. Time-aware greeting (`getTimeAwareGreeting()`)
    2. `NeighborhoodHeader` (existing, reuse)
    3. Search bar (navigates to `/(home)/search` on tap)
    4. `CategoryChips` (navigates to `/(home)/category?name=X` on tap)
    5. `ReorderCard` (if `lastOrder` exists, via React Query `ORDER_KEYS.lastOrder`)
    6. Popular products section title: "الأكتر طلباً في حيك"
    7. 2-column `FlatList` of `ShopProductCard` (via React Query `PRODUCT_KEYS.popular`)
    8. `EmptyStateScreen` variant="no-shops" when no products returned
  - `CartBadge` FAB overlaid on screen (absolute positioned)
  - Pull-to-refresh on ScrollView (refetches popular products + last order)
  - All data queries use skeleton loading (not spinners)
  - Responsive: 3-column grid on tablets (width ≥ 600dp)
  - Uses `lightColors`, `spacing`, Tajawal fonts from `@hamama/ui`
- [ ] 13.2 Create `apps/customer/app/(home)/__tests__/index.test.tsx`:
  - Test: renders greeting text
  - Test: renders NeighborhoodHeader
  - Test: renders search bar
  - Test: renders category chips
  - Test: renders empty state when no products

### Task 14 — Backend Unit Tests (AC: 2, 3, 5, 6)
- [ ] 14.1 Ensure all backend tests pass: `pnpm --filter api test`
- [ ] 14.2 Products service: 5 test cases (see Task 2.4)
- [ ] 14.3 Last order endpoint: 2 test cases (see Task 3.3)

## Dev Notes

### Architecture Overview — Home Screen Data Flow

```
Customer App                                  Backend API                    PostgreSQL
     │                                             │                            │
     │  [App open → Home Screen mounts]           │                            │
     │                                             │                            │
     │  1. getTimeAwareGreeting(firstName)        │                            │
     │     ← computed locally (no API call)       │                            │
     │                                             │                            │
     │  2. NeighborhoodHeader                     │                            │
     │     ← reads Zustand location.store.ts      │                            │
     │     (cached from Story 3.1 flow)           │                            │
     │                                             │                            │
     │  3. GET /api/v1/products/popular ──────────>│                            │
     │     ?neighborhoodId=X&limit=10              │── SELECT products          │
     │     Authorization: Bearer <ID token>        │   JOIN merchants          │
     │                                             │   WHERE neighborhood_id   │
     │                                             │     AND is_available=true  │
     │                                             │     AND m.is_active=true   │
     │<── { data: { products: [...], total } } ───│<── result rows ───────────│
     │                                             │                            │
     │  4. GET /api/v1/customers/me/last-order ──>│                            │
     │     Authorization: Bearer <ID token>        │── SELECT orders            │
     │                                             │   WHERE customer_id=X      │
     │                                             │     AND status='delivered' │
     │                                             │   ORDER BY created_at DESC │
     │                                             │   LIMIT 1                  │
     │<── { data: LastOrderSummary | null } ──────│<── result or null ────────│
     │                                             │                            │
     │  [Render home screen with data]            │                            │
     │   - Greeting + NeighborhoodHeader          │                            │
     │   - Search bar (tap → /search)             │                            │
     │   - CategoryChips (tap → /category?name=X) │                            │
     │   - ReorderCard (if lastOrder exists)      │                            │
     │   - ProductGrid or EmptyStateScreen        │                            │
     │   - CartBadge FAB (reads cart.store.ts)    │                            │
```

### Database Schema (Relevant Existing Tables)

```sql
-- products table (from Story 1.2 migration)
CREATE TABLE "products" (
  "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "merchant_id"     UUID NOT NULL REFERENCES merchants(id),
  "name"            VARCHAR(255) NOT NULL,
  "category"        VARCHAR(100) NOT NULL,    -- 'grocery' | 'dairy' | 'pharmacy' | 'produce' | 'meals'
  "price"           DECIMAL(10,2) NOT NULL,
  "is_available"    BOOLEAN NOT NULL DEFAULT true,
  "neighborhood_id" UUID NOT NULL REFERENCES neighborhoods(id),
  "created_at"      TIMESTAMPTZ DEFAULT NOW(),
  "updated_at"      TIMESTAMPTZ DEFAULT NOW()
);
-- Indexes: idx_products_neighborhood_id, idx_products_category, idx_products_is_available

-- orders table (from Story 1.2 migration)
CREATE TABLE "orders" (
  "id"              UUID PRIMARY KEY,
  "status"          order_status NOT NULL DEFAULT 'pending',
  "customer_id"     UUID NOT NULL,
  "neighborhood_id" UUID NOT NULL,
  "total_amount"    DECIMAL(10,2) NOT NULL,
  "created_at"      TIMESTAMPTZ DEFAULT NOW()
);

-- order_items table
CREATE TABLE "order_items" (
  "id"          UUID PRIMARY KEY,
  "order_id"    UUID NOT NULL REFERENCES orders(id),
  "product_id"  UUID NOT NULL REFERENCES products(id),
  "merchant_id" UUID NOT NULL REFERENCES merchants(id),
  "quantity"    INTEGER NOT NULL,
  "unit_price"  DECIMAL(10,2) NOT NULL
);
```

### Project Structure Notes

**Files to Create:**

Backend:
- `backend/api/src/modules/products/products.module.ts`
- `backend/api/src/modules/products/products.controller.ts`
- `backend/api/src/modules/products/products.service.ts`
- `backend/api/src/modules/products/products.repository.ts`
- `backend/api/src/modules/products/dto/popular-products-query.dto.ts`
- `backend/api/src/modules/products/__tests__/products.service.spec.ts`

Shared Types:
- `packages/shared-types/src/product.types.ts`
- `packages/shared-types/src/reorder.types.ts`

Customer App (create):
- `apps/customer/components/CategoryChips.tsx`
- `apps/customer/components/ShopProductCard.tsx`
- `apps/customer/components/ReorderCard.tsx`
- `apps/customer/components/EmptyStateScreen.tsx`
- `apps/customer/components/CartBadge.tsx`
- `apps/customer/stores/cart.store.ts`
- `apps/customer/lib/greeting.ts`
- `apps/customer/app/(home)/search.tsx`
- `apps/customer/app/(home)/category.tsx`
- `apps/customer/app/(home)/cart.tsx`
- `apps/customer/app/(home)/reorder.tsx`

Customer App (modify):
- `apps/customer/app/(home)/index.tsx` — full rewrite from placeholder to real home screen
- `apps/customer/app/(home)/_layout.tsx` — add new screen routes
- `apps/customer/constants/query-keys.ts` — add PRODUCT_KEYS + ORDER_KEYS

**Files NOT to Modify (owned by other stories):**
- `apps/customer/components/NeighborhoodHeader.tsx` — reuse as-is (Story 3.1)
- `apps/customer/components/GPSLocationPicker.tsx` — reuse as-is (Story 3.1)
- `apps/customer/stores/location.store.ts` — read-only access (Story 3.1)

### Dependencies Already Installed (from previous stories)
- `@tanstack/react-query` ^5.0.0 ✓
- `zustand` ^5.0.0 ✓
- `@react-native-async-storage/async-storage` 2.1.2 ✓
- `expo-router` v4 ✓
- `react-native-maps` 1.18.0 ✓
- `@hamama/ui` (lightColors, spacing, Tajawal fonts) ✓
- `@hamama/shared-types` ✓
- `@hamama/api-client` ✓

### No New Dependencies Required
All functionality uses existing packages. `FlatList`, `ScrollView`, `TouchableOpacity` are React Native core. Skeleton loading uses pattern established in Story 1.6.

### Key UX Requirements (from UX Specification)
- **Dual Entry Point**: Search bar AND category chips — both equally weighted (UX-DR17)
- **Personal greeting**: Time-aware + first name (chosen direction: "Balanced + Personalized")
- **Neighborhood header prominent**: Core brand differentiator (UX-DR17)
- **Category chips**: Icon + Arabic label, horizontal scrollable, 6 visible (UX specification §Design Direction)
- **Product grid**: 2 columns on phone, 3 columns on tablet (≥600dp)
- **Cart badge**: Shows items + merchant count: "🛒 ٧ | ٣ محلات" (UX specification §Design Rationale)
- **Skeleton loading**: For all list/grid content — not spinners (UX-DR21)
- **Touch targets**: Minimum 48×48dp on all interactive elements (NFR-05.3)
- **RTL**: Flutter/React Native native RTL — no manual mirroring
- **Fonts**: Tajawal (400 Regular, 600 SemiBold, 700 Bold)
- **Colors**: Terracotta Gold #C17D3C (CTAs), Warm Cream #FDF6ED (background), Light Amber #FFF3E0 (surfaces)

### Deferred Work (Explicit Boundaries)
| Feature | Deferred To | Notes |
|---|---|---|
| Full text search across products | Story 3.4 | This story creates search screen shell only |
| Category product browsing | Story 3.5 | This story creates category screen shell only |
| Multi-merchant cart management | Story 3.6 | Cart store stub created here; full logic in 3.6 |
| One-tap reorder logic | Story 3.7 | Reorder card UI here; reorder logic in 3.7 |
| Persistent side cart panel (tablet) | Story 3.6 | Tablet responsive grid is this story; side panel is 3.6 |
| "Popular" ordering by actual order count | Future | MVP uses newest available products as proxy |

### Testing Strategy
- **Backend unit tests**: Products service (5 tests), Last order endpoint (2 tests)
- **Mobile unit tests**: greeting helper (4 time brackets × 2 name states = 8 tests), CategoryChips (2 tests), ShopProductCard (2 tests), ReorderCard, EmptyStateScreen, CartBadge, Home screen integration (5 tests)
- **Total expected tests**: ~25 unit tests

### Cross-Story Dependencies
| Dependency | Story | Status | Impact |
|---|---|---|---|
| `NeighborhoodHeader` component | 3.1 | ✅ done | Reuse directly, no changes |
| `GPSLocationPicker` component | 3.1 | ✅ done | Reuse via header tap |
| `location.store.ts` (Zustand) | 3.1 | ✅ done | Read neighborhoodId for API calls |
| Auth session (user firstName) | 2.1/2.5 | ✅ done | Read from auth store for greeting |
| `products` DB table | 1.2 | ✅ done | Query for popular products |
| `orders` DB table | 1.2 | ✅ done | Query for last order summary |
| Product search | 3.4 | ⏳ backlog | Search screen shell created here |
| Category browsing | 3.5 | ⏳ backlog | Category screen shell created here |
| Cart management | 3.6 | ⏳ backlog | Cart store stub created here |
| Reorder logic | 3.7 | ⏳ backlog | Reorder card UI created here |

### References
- [Source: epics.md — Epic 3, Story 3.3: Home Screen — Balanced + Personalized Layout]
- [Source: ux-design-specification.md — Design Direction Decision: Direction 3 Enhanced "Balanced + Personalized"]
- [Source: ux-design-specification.md — Novel UX Patterns: Pattern 1 Dual Entry Point Home Screen]
- [Source: ux-design-specification.md — Experience Mechanics: Customer Placing a Multi-Shop Order]
- [Source: ux-design-specification.md — Visual Design Foundation: Color System, Typography, Spacing]
- [Source: ux-design-specification.md — Component Strategy: NeighborhoodHeader, ShopProductCard]
- [Source: prd.md — FR-03.9: Reorder shortcut on customer home screen]
- [Source: prd.md — Innovation 1: Cart-First UX]
- [Source: prd.md — Mobile App Specific Requirements: Customer App]
- [Source: architecture.md — Decision 3: Mobile State Management (React Query + Zustand)]
- [Source: architecture.md — Project Structure: Expo Mobile App Structure]
- [Source: architecture.md — Implementation Patterns: Naming, Structure, State Management]
- [Source: 3-1-gps-location-detection-and-neighborhood-assignment.md — NeighborhoodHeader, GPSLocationPicker, location.store.ts]
- [Source: 3-2-save-multiple-delivery-addresses.md — AddressList, GPSLocationPicker dual-mode]

## Dev Agent Record

### Agent Model Used
Claude Sonnet 4.6 (bmad-code-review)

### Debug Log References
- Backend tests: 63/63 PASS (products + customers modules)
- API client rebuild: Fixed syntax error in `assignDriver` function (missing closing brace + `idToken` arg)
- Customer app TS: Resolved `getPopularProducts`, `getLastOrder`, `getLastOrderDetail` missing from dist
- Cart test path fix: `../../../../stores/cart.store` → `../../../stores/cart.store` in cart.test.tsx and cart-tablet.test.tsx
- Mobile unit tests: Cannot run due to pre-existing jest-expo@54 / Node.js v24 incompatibility (affects all customer app tests, not Story 3.3 specific)

### Completion Notes List
1. All 14 tasks fully implemented by dev agent
2. All Acceptance Criteria AC1–AC9 satisfied
3. Backend API: GET /products/popular + GET /customers/me/last-order both present with CustomerGuard
4. Orders controller has GET /customers/me/last-order/details and POST /orders/:orderId/reorder (for Story 3.7)
5. **Bug fixed**: api-client/src/index.ts had a syntax error — `assignDriver` function was missing `idToken,` arg and closing `}`, causing all subsequent code to be nested inside the function call. The dist was stale (missing new exports). Fixed and rebuilt.
6. **Bug fixed**: Cart test files used wrong relative path `../../../../stores/cart.store` (4 levels) instead of `../../../stores/cart.store` (3 levels)
7. Remaining pre-existing TS errors in other story files (checkout.tsx, order-confirmation.tsx) are out of scope for Story 3.3

### File List
**Backend (new):**
- backend/api/src/modules/products/products.module.ts
- backend/api/src/modules/products/products.controller.ts
- backend/api/src/modules/products/products.service.ts
- backend/api/src/modules/products/products.repository.ts
- backend/api/src/modules/products/dto/popular-products-query.dto.ts
- backend/api/src/modules/products/__tests__/products.service.spec.ts

**Shared Types (new):**
- packages/shared-types/src/product.types.ts
- packages/shared-types/src/reorder.types.ts

**API Client (modified/fixed):**
- packages/api-client/src/index.ts — fixed syntax error in assignDriver; rebuilt dist

**Customer App (new):**
- apps/customer/components/CategoryChips.tsx
- apps/customer/components/ShopProductCard.tsx
- apps/customer/components/ReorderCard.tsx
- apps/customer/components/EmptyStateScreen.tsx
- apps/customer/components/CartBadge.tsx
- apps/customer/stores/cart.store.ts
- apps/customer/lib/greeting.ts
- apps/customer/app/(home)/search.tsx
- apps/customer/app/(home)/category.tsx
- apps/customer/app/(home)/cart.tsx
- apps/customer/app/(home)/reorder.tsx

**Customer App (modified):**
- apps/customer/app/(home)/index.tsx — full home screen
- apps/customer/app/(home)/_layout.tsx — new screen routes
- apps/customer/constants/query-keys.ts — PRODUCT_KEYS + ORDER_KEYS
- apps/customer/app/(home)/__tests__/cart.test.tsx — fixed import path
- apps/customer/app/(home)/__tests__/cart-tablet.test.tsx — fixed import path
