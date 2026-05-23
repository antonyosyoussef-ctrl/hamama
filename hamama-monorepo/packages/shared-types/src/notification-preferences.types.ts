/**
 * Notification preference types — Story 13-4: Notification Preferences Center
 */

/** All notification categories. Critical = always on, cannot be toggled off. */
export type NotificationCategory =
  | 'order_status'          // critical — order updates (cannot be disabled)
  | 'order_ready'           // critical — driver is nearby
  | 'promotions'            // marketing deals & flash offers
  | 'loyalty_points'        // Bweintz points earned/expiry
  | 'merchant_news'         // new merchants in your area
  | 'survey'                // customer satisfaction surveys
  | 'merchant_orders'       // merchant: new order arrived (critical for merchants)
  | 'merchant_payout'       // merchant: payout processed
  | 'driver_pickup'         // driver: new pickup assigned (critical for drivers)

export const CRITICAL_CATEGORIES: NotificationCategory[] = [
  'order_status',
  'order_ready',
  'merchant_orders',
  'driver_pickup',
]

export type NotificationPreferences = Record<NotificationCategory, boolean>

export interface GetNotificationPreferencesResponse {
  preferences: NotificationPreferences
}

export interface UpdateNotificationPreferencesRequest {
  preferences: Partial<NotificationPreferences>
}
