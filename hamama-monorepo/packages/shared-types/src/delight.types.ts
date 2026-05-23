// Story 7.4: First-Order DelightMoment Animation

/**
 * Second-order coupon issued once per customer after their first delivered order.
 * Displayed inside the DelightMoment overlay.
 */
export interface SecondOrderCoupon {
  /** Flat discount amount in EGP */
  discountEGP: number
  /** ISO 8601 expiry — null means no expiry */
  expiresAt: string | null
}

/**
 * Included in OrderDetailResponse when all of the following are true:
 *  - Order status is 'delivered'
 *  - This is the customer's first ever delivered order (isFirstDelivered = true)
 *  - The customer has not yet seen the delight animation (hasSeenFirstOrderDelight = false)
 */
export interface FirstOrderDelightInfo {
  eligible: true
  coupon: SecondOrderCoupon
}

/**
 * Response body for POST /orders/:orderId/delight-ack
 */
export interface AckFirstOrderDelightResponse {
  acknowledged: boolean
}
