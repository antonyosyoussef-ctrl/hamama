/**
 * Delivery Fee Types — Story 15-1 + 15-2 + 15-3
 *
 * Per-merchant delivery fee configuration, settlement tracking, and BI reports.
 */

// ── Story 15-1: Per-merchant delivery fee config ──────────────────────────

export type DeliveryFeeType = 'flat' | 'percent'

export interface MerchantDeliveryFeeConfig {
  merchantId: string
  merchantName: string
  deliveryFeeType: DeliveryFeeType
  deliveryFeeValue: number // EGP amount (flat) or percentage (percent, e.g. 5 = 5%)
}

export interface UpdateDeliveryFeeRequest {
  deliveryFeeType: DeliveryFeeType
  deliveryFeeValue: number // must be > 0; for percent must be > 0 and <= 100
}

export interface UpdateDeliveryFeeResponse {
  ok: boolean
  merchantId: string
  deliveryFeeType: DeliveryFeeType
  deliveryFeeValue: number
}

// ── Story 15-2: Settlement tracking ──────────────────────────────────────

export interface DeliveryFeeSettlementRow {
  id: string
  merchantId: string
  merchantName: string
  orderId: string
  orderCreatedAt: string
  orderStatus: string
  deliveryFeeEgp: number
  settled: boolean
  settledAt: string | null
  settledByAdminId: string | null
  createdAt: string
}

export interface SettleMerchantDeliveryFeesRequest {
  merchantId: string
  /** Settle all pending settlements up to this date (ISO). Omit to settle all pending. */
  beforeDate?: string
}

export interface SettleMerchantDeliveryFeesResponse {
  ok: boolean
  settledCount: number
  settledTotalEgp: number
}

// ── Story 15-3: Admin delivery fee BI reports ─────────────────────────────

export interface MerchantDeliveryFeeSummaryRow {
  merchantId: string
  merchantName: string
  neighborhoodName: string
  deliveryFeeType: DeliveryFeeType
  deliveryFeeValue: number
  totalOrdersWithFee: number
  totalDeliveryFeesEgp: number
  pendingSettlementEgp: number
  settledEgp: number
}
