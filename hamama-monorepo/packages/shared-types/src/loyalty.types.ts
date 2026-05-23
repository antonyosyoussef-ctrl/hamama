/**
 * Loyalty Types — Story 11.4: حمامة بوينتس
 *
 * Shared between backend and customer app.
 * 1 point = 1 EGP discount. Points are integers (fractions floored).
 */

/** The type of a loyalty transaction */
export type LoyaltyTransactionType = 'earned' | 'redeemed' | 'expired'

/** Response from GET /api/v1/loyalty/balance */
export interface LoyaltyBalanceResponse {
  balance: number          // current points balance
  lastUpdatedAt: string | null  // ISO 8601 — when balance last changed
}

/** Single entry in the loyalty history timeline */
export interface LoyaltyHistoryItem {
  id: string
  type: LoyaltyTransactionType
  amount: number           // positive = earned, negative = redeemed
  orderId: string | null
  note: string | null
  createdAt: string        // ISO 8601
}

/** Response from GET /api/v1/loyalty/history */
export interface LoyaltyHistoryResponse {
  balance: number
  transactions: LoyaltyHistoryItem[]
  total: number
  page: number
  pageSize: number
}
