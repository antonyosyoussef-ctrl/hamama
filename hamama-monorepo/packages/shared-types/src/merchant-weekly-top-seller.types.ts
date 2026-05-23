/**
 * Merchant Weekly Top-Seller Notification Types — Story 8.3
 */

/**
 * FCM data payload sent for the weekly top-seller celebratory notification.
 *
 * All values are strings because FCM data payloads only support string values.
 */
export interface MerchantWeeklyTopSellerNotificationPayload {
  /** Discriminator — always 'merchant_weekly_top_seller' */
  type: 'merchant_weekly_top_seller'
  /** Display name of the top-selling product */
  productName: string
  /** Number of orders that included this product (stringified integer) */
  orderCount: string
  /**
   * Deep-link route target.
   * Navigates to the earnings screen with the weekly tab selected.
   * Value: '/(home)/earnings?tab=week'
   */
  deepLink: string
}
