/**
 * Subscription Types — Story 8.2: Subscription Tier Display & Feature Comparison
 *                      Story 8.4: 7-Day Trial Expiry Alert & Subscription Gate
 *
 * Shared between backend and merchant app.
 */

/** The three merchant subscription tiers */
export type MerchantSubscriptionTier = 'trial' | 'basic' | 'premium'

/** Status of the active subscription slot */
export type MerchantSubscriptionStatus = 'active' | 'expired' | 'cancelled'

/** Static feature comparison entry shown in the comparison table */
export interface TierFeature {
  /** Arabic display label for the feature row */
  labelAr: string
  /** Value for trial tier */
  trial: string
  /** Value for basic tier */
  basic: string
  /** Value for premium tier */
  premium: string
}

/** Full details for one tier in the comparison table */
export interface TierDetails {
  tier: MerchantSubscriptionTier
  /** Arabic display label for the tier */
  labelAr: string
  /** Max products allowed; null = unlimited */
  productLimit: number | null
  /** Platform commission rate as a percentage, e.g. 15.0 = 15% */
  commissionRatePct: number
  /** Whether premium listing is enabled */
  priorityListing: boolean
  /** Monthly price in EGP; null = free (trial / basic) */
  priceEGP: number | null
}

/** Response from GET /merchant/subscription */
export interface MerchantSubscriptionResponse {
  merchantId: string
  currentTier: MerchantSubscriptionTier
  status: MerchantSubscriptionStatus
  /** ISO 8601 — when the 7-day trial started */
  trialStartedAt: string | null
  /** ISO 8601 — when the current paid subscription expires; null for trial/basic */
  subscriptionExpiresAt: string | null
  /** Calendar days until trial or subscription expires; null if no expiry */
  daysRemaining: number | null
  /**
   * Story 8.4 — whether the trial/subscription has expired with no active plan.
   * Backend enforces this; app uses it to show the paywall.
   */
  isExpired: boolean
  /**
   * Story 8.4 — reason for gating, or null when access is open.
   * 'trial_expired': 7-day free trial ended without subscribing.
   * 'subscription_expired': A paid subscription lapsed.
   */
  gateReason: 'trial_expired' | 'subscription_expired' | null
  /**
   * Story 8.4 — UI warning level for the trial expiry banner.
   * 'none':   > 3 days remaining (or not on trial)
   * 'yellow': ≤ 3 days remaining
   * 'red':    ≤ 1 day remaining
   */
  trialWarningState: 'none' | 'yellow' | 'red'
  /** All three tier definitions for the comparison table */
  tiers: TierDetails[]
  /** True when the merchant is on trial or basic — shows upgrade CTA */
  canUpgrade: boolean
}

// ─── Story 8.4 — Deep-link / route helpers ────────────────────────────────────

/**
 * In-app route constants used by the subscription gate and warning banner.
 * All values are Expo Router hrefs (hamama-merchant scheme).
 */
export const SUBSCRIPTION_ROUTES = {
  /** Opens the subscription upgrade screen (Story 8.2) */
  upgrade: '/(home)/subscription' as const,
  /** WhatsApp / support deep link — set via env EXPO_PUBLIC_SUPPORT_URL */
  support: process.env['EXPO_PUBLIC_SUPPORT_URL'] ?? 'https://wa.me/201000000000',
} as const

/** Response from POST /merchant/subscription/upgrade */
export interface SubscriptionUpgradeInitResponse {
  /** Paymob payment token — use with Paymob SDK/iframe on the client */
  paymentToken: string
  /** Redirect URL for wallet-based payment; null for card-based integrations */
  redirectUrl: string | null
  /** Internal subscription payment reference (for status polling) */
  subscriptionRef: string
}

// ─── Story 11.1: Customer (Hamama Plus) Subscription ─────────────────────────

/** Status of the customer's Hamama Plus subscription */
export type CustomerSubscriptionStatus = 'active' | 'expired' | 'cancelled'

/** Monthly plan definition */
export interface CustomerSubscriptionPlan {
  /** Plan identifier */
  planId: 'hamama_plus'
  /** Arabic display name */
  nameAr: string
  /** Monthly price in EGP */
  priceEGP: number
  /** Delivery fee after subscription (always 0) */
  deliveryFeeEGP: number
  /** Discount percentage applied to subtotal */
  discountPct: number
}

/** Response from GET /customer/subscription */
export interface CustomerSubscriptionResponse {
  /** Whether the customer currently has an active subscription */
  isActive: boolean
  status: CustomerSubscriptionStatus | null
  /** ISO 8601 — subscription start date; null when never subscribed */
  startedAt: string | null
  /** ISO 8601 — subscription expiry date; null when never subscribed */
  expiresAt: string | null
  /** Whether auto-renewal is enabled */
  autoRenew: boolean
  /** Plan details (static, always returned for display purposes) */
  plan: CustomerSubscriptionPlan
}

/** Response from POST /customer/subscription/checkout */
export interface CustomerSubscriptionCheckoutResponse {
  /** Paymob payment token — use with Paymob SDK/iframe on the client */
  paymentToken: string
  /** Redirect URL for wallet-based payment; null for card-based */
  redirectUrl: string | null
}

/** Static Hamama Plus plan definition */
export const HAMAMA_PLUS_PLAN: CustomerSubscriptionPlan = {
  planId: 'hamama_plus',
  nameAr: 'حمامة بلس',
  priceEGP: 99,
  deliveryFeeEGP: 0,
  discountPct: 10,
}
