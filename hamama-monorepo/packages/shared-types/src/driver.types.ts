// ─── Story 6.6: Star Driver Badge & Performance Visibility ──────────────────
export type DriverTier = 'standard' | 'star' | 'vip'

export interface StarDriverBadge {
  tier: DriverTier
  /** Localised display label */
  label: string          // e.g. 'سائق نجمة'
  /** True when the badge icon should be shown in UI */
  isVisible: boolean
}

export type DriverStatus = 'offline' | 'available' | 'on_delivery'

export interface Driver {
  id: string
  fullName: string
  phoneNumber: string
  tier: DriverTier
  badge: StarDriverBadge
  status: DriverStatus
  neighborhoodId: string
  vehicleType: string
  idVerified: boolean
  createdAt: string   // ISO 8601
  updatedAt: string   // ISO 8601
}

/** Tier change audit entry — Story 6.6 AC5 */
export interface DriverTierChangeLog {
  driverId: string
  previousTier: DriverTier
  newTier: DriverTier
  reason: string           // e.g. 'promoted_to_star' | 'demoted_to_standard'
  changedAt: string        // ISO 8601
}

// ─── Story 6.7: VIP Driver Tier & Progression Screen ────────────────────────

/** Gaps between driver's current metrics and the NEXT tier's entry criteria */
export interface DriverNextTierGaps {
  /** Additional rated deliveries needed to satisfy the window requirement; null if already met */
  ratingsNeededCount: number | null
  /** How much more average rating is needed (0 = already meets threshold) */
  ratingGap: number
  /** Completion-rate shortfall (0–1 scale); null when not required for next tier */
  completionRateGap: number | null
  /** Tenure months still needed; null when not required for next tier */
  tenureMonthsGap: number | null
}

/**
 * Full tier-progression data returned by GET /api/v1/driver/me/tier-progress.
 * Powers the مستواك كسائق screen (Story 6.7 AC1–3).
 */
export interface DriverTierProgressResponse {
  currentTier: DriverTier
  /** Rolling avg rating over the last 50 rated deliveries (star-tier window) */
  rollingRating50: number | null
  /** Rolling avg rating over the last 200 rated deliveries (VIP-tier window) */
  rollingRating200: number | null
  /** Total number of rated (scored) deliveries for this driver */
  ratedDeliveryCount: number
  /** Completion rate as a fraction 0–1 (delivered / assigned orders) */
  completionRate: number
  /** Driver tenure in full calendar months since account creation */
  tenureMonths: number
  /**
   * Gaps toward the NEXT tier.
   * null when driver is already at VIP (top tier — no further advancement).
   */
  nextTierGaps: DriverNextTierGaps | null
}

/** Tier-evaluation nightly-job audit-log reason values */
export type DriverTierChangeReason =
  | 'promoted_to_star'
  | 'demoted_to_standard'
  | 'promoted_to_vip'
  | 'demoted_to_star'
  | 'vip_downgrade_warning'

/**
 * Driver identity card shown to customer during active delivery.
 * Story 6.6 AC2, Story 7.1 AC1/AC3/AC4.
 *
 * Only customer-safe fields — no phone, no National ID, no private docs.
 */
export interface CustomerDriverIdentityCard {
  driverId: string
  firstName: string           // first name only — Story 7.1 AC1
  tier: DriverTier
  badge: StarDriverBadge | null  // null for standard-tier drivers
  photoUrl: string | null        // null → UI renders default avatar with initial
  vehicleDescription: string | null  // e.g. 'دراجة نارية بيضاء'
  rating: number | null         // running avg 1–5; null until enough deliveries
}

// ─── Story 6.1: Driver Assignment & Multi-Stop Route Display ─────────────────

/** A single merchant pickup stop in a driver route */
export interface DriverStop {
  stopOrder: number         // 1-indexed sequence
  merchantId: string
  merchantName: string
  itemCount: number
  distanceKm: number        // approximate distance from driver position or previous stop
  lat: number | null        // null when merchant GPS is missing
  lng: number | null
  pickupStatus: PickupStopStatus  // Story 6.2: per-stop pickup tracking
}

/** Full route assigned to the driver for one order/batch */
export interface DriverRoute {
  orderId: string
  stops: DriverStop[]       // max 3 merchants
  neighborhoodId: string
  estimatedEarningsEGP: number
  /** Story 7.5 AC4: shown on driver delivery card for senior customers */
  seniorNote?: string
}

// ─── Story 6.2: Per-Merchant Pickup Confirmation ────────────────────────────

export type PickupStopStatus = 'pending' | 'picked_up'

/** Per-merchant pickup confirmation response from POST /api/v1/orders/:id/pickup */
export interface PickupConfirmationResponse {
  orderId: string
  merchantId: string
  stopOrder: number
  pickedUpAt: string          // ISO 8601
  remainingStops: number      // 0 means order is now fully picked_up
  orderStatus: 'picked_up' | 'ready'  // transitions to picked_up on last stop
}

/** Response from POST /api/v1/orders/:id/assign-driver */
export interface AssignDriverResponse {
  orderId: string
  driverId: string
  route: DriverRoute
}

// ─── Story 6.4: Instant Cashout to Vodafone Cash ────────────────────────────

export type DriverCashoutStatus = 'pending' | 'processing' | 'success' | 'failed'

/** Driver wallet balance response from GET /api/v1/driver/me/wallet */
export interface DriverWalletBalance {
  balanceEGP: number
  vodafoneCashPhone: string | null   // masked: "010****5678" or null if not set
}

/** Request body for POST /api/v1/driver/me/cashout */
export interface DriverCashoutRequest {
  idempotencyKey: string             // UUID generated by client to prevent double-spend
}

/** Response from POST /api/v1/driver/me/cashout */
export interface DriverCashoutResponse {
  cashoutId: string
  status: DriverCashoutStatus
  amountEGP: number
  vodafoneCashPhone: string          // masked phone shown in confirmation
  paymobReferenceId: string | null   // filled after Paymob confirms
}

// ─── Story 6.5: Driver Earnings Dashboard ────────────────────────────────────

/** Period granularity for earnings queries */
export type DriverEarningsPeriod = 'today' | 'week' | 'month'

/** Aggregated summary for a specific earnings period */
export interface DriverEarningsSummary {
  periodEGP: number          // total driver earnings (delivery fee cut) in EGP minor-unit representation (Decimal stored as number)
  completedOrders: number    // count of delivered orders in period
  totalDistanceKm: number    // sum of estimated route distances in km
  availableBalanceEGP: number // current wallet balance available for cashout
  currency: 'EGP'            // explicit currency code
  distanceUnit: 'km'         // explicit distance unit
}

/** Single completed order row shown in the earnings list */
export interface DriverEarningsOrder {
  orderId: string
  deliveredAt: string          // ISO 8601
  earningsEGP: number          // driver cut for this order
  distanceKm: number           // estimated delivery distance
  pickupAddress: string        // human-readable merchant/area name
  deliveryAddress: string      // human-readable customer area name
  orderValueEGP: number        // total order value (for driver context)
}

/** Response shape for GET /api/v1/drivers/earnings */
export interface DriverEarningsResponse {
  summary: DriverEarningsSummary
  orders: DriverEarningsOrder[]
  period: DriverEarningsPeriod
  page: number
  pageSize: number
  totalOrders: number
}
