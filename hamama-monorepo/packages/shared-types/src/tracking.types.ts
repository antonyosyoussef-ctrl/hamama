import type { OrderStatus } from './order.types'
import type { CustomerDriverIdentityCard } from './driver.types'

/**
 * Real-time driver GPS position for a single order.
 * Stored in Redis SETEX 30 s; returned by GET /api/v1/orders/:id/driver-location.
 * Story 13-1.
 */
export interface DriverLocationUpdate {
  orderId: string
  driverId: string
  lat: number
  lng: number
  etaMinutes: number
  updatedAt: string // ISO 8601
}

/**
 * Request body for POST /api/v1/driver/location.
 * Story 13-1.
 */
export interface PushDriverLocationRequest {
  orderId: string
  lat: number
  lng: number
}

/**
 * Live tracking state for an order.
 * Returned by GET /api/v1/orders/:orderId/tracking
 * Story 4.5 AC3, Story 7.1 AC1/AC3/AC4/AC5.
 */
export interface OrderTrackingResponse {
  orderId: string
  status: OrderStatus
  etaMin: number          // always a range, never single minute
  etaMax: number
  updatedAt: string       // ISO 8601
  neighborhoodId: string
  /** Populated once a driver is assigned. null until then. Story 7.1 */
  driverIdentity: CustomerDriverIdentityCard | null
}

/**
 * Response from GET /api/v1/orders/:orderId/call-driver
 * Story 7.1 AC2 — masked call info; never exposes real phone number.
 */
export interface CallDriverResponse {
  /** Masked display string e.g. '010****5678' — for UI reassurance only, not dialable */
  maskedDisplay: string
  /** True when a real VoIP proxy is not configured (MVP fallback) */
  fallback: boolean
  /** Arabic message shown to customer when fallback=true */
  fallbackNote: string
}
