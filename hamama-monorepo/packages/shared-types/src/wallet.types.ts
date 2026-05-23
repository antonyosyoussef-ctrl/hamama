/**
 * Wallet Types — Story 12.5: Hamama Pay Wallet Ledger & Top-Up
 *
 * WalletBalance — current available + pending EGP.
 * WalletTransaction — immutable ledger row.
 * WalletTopUpRequest / WalletTopUpResponse — initiate a top-up via Paymob iframe.
 * WalletResponse — GET /wallet/me response.
 * WalletTransactionPage — cursor-paginated history.
 *
 * MONEY CONVENTION: all EGP amounts are Decimal serialised as string to prevent
 * IEEE-754 float precision loss. Never parse to JS Number for display — use
 * toFixed(2) on the raw string.
 */

export type WalletTransactionType =
  | 'top_up'
  | 'order_charge'
  | 'order_refund'
  | 'reservation'
  | 'reservation_release'

export type WalletTransactionStatus = 'pending' | 'completed' | 'failed'

export interface WalletBalance {
  /** Current spendable balance as a Decimal string, e.g. "150.00" */
  availableEgp: string
  /** Pending (in-flight) balance as a Decimal string */
  pendingEgp: string
}

export interface WalletTransaction {
  id: string
  type: WalletTransactionType
  status: WalletTransactionStatus
  /** Absolute amount as Decimal string — positive for credits, positive for debits (use type to determine direction) */
  amountEgp: string
  /** Running balance after this transaction — set on completion */
  balanceAfterEgp: string
  createdAt: string
  paymobTransactionId: string | null
  orderId: string | null
  descriptionAr: string
}

export interface WalletTopUpRequest {
  /** Amount in EGP to top up. Must be a positive integer value (e.g. 50, 100, 200, 500). */
  amountEgp: number
}

export interface WalletTopUpResponse {
  /** Paymob iframe URL — open in WebView to let the customer complete card payment */
  paymobIframeUrl: string
  /** Hamama internal reference for this top-up (used to track in webhook) */
  internalRef: string
}

export interface WalletResponse {
  balance: WalletBalance
  /** Last N transactions (most recent first) */
  transactions: WalletTransaction[]
}

export interface WalletTransactionPage {
  transactions: WalletTransaction[]
  /** Cursor for next page — null when no more results */
  nextCursor: string | null
}

// ─── Story 12.6: Reserve / Capture / Release ──────────────────────────────────

export interface WalletReservationResult {
  ok: true
  reservationRef: string
  /** Available balance after reservation as Decimal string */
  balanceAfterEgp: string
}

export interface WalletReleaseResult {
  ok: true
  /** Available balance after release as Decimal string */
  balanceAfterEgp: string
}
