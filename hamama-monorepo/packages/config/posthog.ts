/**
 * Shared PostHog analytics event names for all Hamama apps (AC3).
 * Use these constants instead of raw strings to prevent typos.
 */
export const PostHogEvents = {
  // Order lifecycle events
  ORDER_PLACED: 'order_placed',
  ORDER_CANCELLED: 'order_cancelled',
  ORDER_DELIVERED: 'order_delivered',

  // Merchant events
  MERCHANT_ACCEPTED: 'merchant_accepted',
  MERCHANT_REJECTED: 'merchant_rejected',
  MERCHANT_MARKED_READY: 'merchant_marked_ready',

  // Driver events
  DRIVER_CASHOUT_REQUESTED: 'driver_cashout_requested',
  DRIVER_PICKUP_CONFIRMED: 'driver_pickup_confirmed',
  DRIVER_DELIVERY_CONFIRMED: 'driver_delivery_confirmed',

  // Auth events
  USER_REGISTERED: 'user_registered',
  USER_LOGGED_IN: 'user_logged_in',
  USER_LOGGED_OUT: 'user_logged_out',

  // App lifecycle events
  APP_OPENED: 'app_opened',
} as const

export type PostHogEventName = (typeof PostHogEvents)[keyof typeof PostHogEvents]
