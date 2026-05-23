import type { OrderStatus } from './order.types'

export interface BaseSocketEvent {
  eventId: string         // UUID for deduplication
  timestamp: string       // ISO 8601
  neighborhoodId: string  // always present — multi-tenancy
}

export interface OrderStatusChangedEvent extends BaseSocketEvent {
  orderId: string
  fromStatus: OrderStatus
  toStatus: OrderStatus
  changedBy: string       // user id
}

export interface NewOrderEvent extends BaseSocketEvent {
  orderId: string
  merchantId: string
  itemCount: number
  totalAmount: number
}

export interface DriverLocationUpdatedEvent extends BaseSocketEvent {
  driverId: string
  lat: number
  lng: number
  accuracyMeters?: number
}

export interface OrderCancelledEvent extends BaseSocketEvent {
  orderId: string
  cancelledBy: string
  reason: string
}

// ─── Story 5.3: Audio Alert & Lock-Screen Order Acceptance ───────────────────

/**
 * Socket.IO event emitted to merchant room when a new order arrives.
 * Event name: merchant:new_order
 */
export interface MerchantNewOrderEvent extends BaseSocketEvent {
  orderId: string
  merchantId: string
  customerFirstName: string
  itemCount: number
  totalAmount: number
  /** ISO 8601 — when acceptance window expires (3 minutes from createdAt) */
  expiresAt: string
}

/**
 * Notification action metadata attached to the OS push notification.
 * Used by NotificationPayloadHandler to route the inline قبول action.
 */
export interface MerchantNotificationAction {
  type: 'accept_order'
  orderId: string
  merchantId: string
}

// ─── Story 6.1: Driver Assignment & Multi-Stop Route Display ─────────────────

import type { DriverRoute } from './driver.types'

/**
 * Socket.IO event emitted to a specific driver when a new order batch is dispatched.
 * Event name: driver:new_assignment
 */
export interface DriverAssignmentEvent extends BaseSocketEvent {
  orderId: string
  driverId: string
  merchantNames: string[]
  estimatedEarningsEGP: number
  route: DriverRoute
  /** ISO 8601 — acceptance window; card should auto-dismiss after this time */
  expiresAt: string
}

// ─── Story 6.2: Per-Merchant Pickup Confirmation ─────────────────────────────

/**
 * Socket.IO event emitted to the customer and merchant rooms when a stop is confirmed.
 * Event name: driver:pickup_stop_updated
 */
export interface PickupStopUpdatedEvent extends BaseSocketEvent {
  orderId: string
  merchantId: string
  stopOrder: number
  remainingStops: number
  /** ISO 8601 — when this stop was confirmed */
  pickedUpAt: string
  /** true when this was the last stop — order is now picked_up */
  orderFullyPickedUp: boolean
}

// ─── Story 15-1: Payment Retry ────────────────────────────────────────────────

/**
 * Emitted via Socket.IO to the customer order room when all payment retry
 * attempts are exhausted.
 * Event name: order:payment_failed
 */
export interface OrderPaymentFailedEvent extends BaseSocketEvent {
  orderId: string
  paymentMethod: string
  attempt: number
  reason: string
}

/**
 * Internal job data for the BullMQ payment-retry queue.
 */
export interface PaymentRetryEvent {
  orderId: string
  attempt: number
  paymentMethod: string
  reason: string
}
