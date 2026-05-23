/**
 * Flash Deal Types — Story 11.5: عروض فلاش
 *
 * Shared between backend and customer/merchant apps.
 */

/** Lifecycle status of a flash deal */
export type FlashDealStatus = 'active' | 'expired' | 'cancelled'

/** Allowed durations in hours for a flash deal */
export type FlashDealDurationHours = 1 | 2 | 4 | 8

/** Full flash deal shape (returned from API) */
export interface FlashDeal {
  id: string
  merchantId: string
  merchantName: string
  productId: string
  productName: string
  discountPercent: number      // 10–70
  originalPrice: number        // EGP — stored at creation time
  dealPrice: number            // EGP — originalPrice * (1 - discountPercent/100), floored to 2dp
  note: string | null          // optional merchant note, max 60 chars
  status: FlashDealStatus
  startsAt: string             // ISO 8601
  expiresAt: string            // ISO 8601
  createdAt: string            // ISO 8601
}

/** Request body for creating a flash deal */
export interface CreateFlashDealRequest {
  productId: string
  discountPercent: number          // 10–70
  durationHours: FlashDealDurationHours
  note?: string                    // max 60 chars
}

/** Response from POST /merchant/flash-deals and GET /merchant/flash-deals */
export interface FlashDealResponse {
  deals: FlashDeal[]
}

/** Response from GET /flash-deals/active — active deals in customer's neighborhood */
export interface ActiveFlashDealsResponse {
  deals: FlashDeal[]
}
