/**
 * Query Keys — Customer App
 *
 * Centralized React Query key factories.
 * NEVER inline query keys; always use these factories.
 *
 * Pattern: KEY_DOMAIN.qualifier(params)
 * Reference: architecture.md — React Query Key Convention
 */

// ─── Story 3.1: Location & Neighborhood ───────────────────────────────────────

export const LOCATION_KEYS = {
  /** Nearest neighborhood by GPS coordinates */
  nearest: (lat: number, lng: number) => ['neighborhoods', 'nearest', lat, lng] as const,
  /** Full list of active neighborhoods (for manual selection) */
  all: ['neighborhoods', 'all'] as const,
} as const
// ─── Story 3.2: Customer Addresses ────────────────────────────────────────────

export const ADDRESS_KEYS = {
  /** List of all saved addresses for the customer */
  list: ['addresses', 'list'] as const,
  /** Single address detail */
  detail: (id: string) => ['addresses', 'detail', id] as const,
} as const

// ─── Story 3.3: Products & Orders ─────────────────────────────────────────────

export const PRODUCT_KEYS = {
  /** Popular products by neighborhood */
  popular: (neighborhoodId: string) => ['products', 'popular', neighborhoodId] as const,
  /** Products by category in a neighborhood */
  byCategory: (neighborhoodId: string, category: string) => ['products', 'category', neighborhoodId, category] as const,
  /** Search products by query in a neighborhood — Story 3.4 */
  search: (neighborhoodId: string, query: string) => ['products', 'search', neighborhoodId, query] as const,
} as const

export const PRODUCT_VISIBILITY_REFRESH_MS = 5_000

export const RECOMMENDATION_KEYS = {
  /** Personalized/fallback product recommendations by neighborhood — Story 12.1 */
  products: (neighborhoodId: string) => ['recommendations', 'products', neighborhoodId] as const,
} as const

export const RECIPE_KEYS = {
  /** Active recipe list by neighborhood — Story 12.2 */
  list: (neighborhoodId: string) => ['recipes', 'list', neighborhoodId] as const,
} as const

export const VOICE_ORDER_MUTATION_KEY = ['voice-order', 'parse'] as const

export const ORDER_KEYS = {  /** Last delivered order for reorder shortcut */
  lastOrder: ['orders', 'last'] as const,
  /** Last delivered order full details — Story 3.7 */
  lastOrderDetail: ['orders', 'last', 'detail'] as const,
  /** All orders cache invalidation — Story 4.1 */
  all: ['orders'] as const,
  /** First-order eligibility check — Story 4.1 */
  firstOrderEligible: ['orders', 'first-order-eligible'] as const,
  /** Single order detail — Story 4.2 */
  detail: (orderId: string) => ['orders', 'detail', orderId] as const,
  /** Live tracking state — Story 4.5 */
  tracking: (orderId: string) => ['orders', 'tracking', orderId] as const,
} as const

// ─── Story 12.5: Hamama Pay Wallet ────────────────────────────────────────────

export const WALLET_KEYS = {
  /** Wallet balance + last N transactions */
  me: ['wallet', 'me'] as const,
  /** Cursor-paginated transaction history */
  transactions: ['wallet', 'transactions'] as const,
} as const