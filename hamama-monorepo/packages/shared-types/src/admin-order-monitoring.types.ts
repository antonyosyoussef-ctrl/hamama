/**
 * Admin Order Monitoring Types — Story 9.1: Real-Time Order Monitoring Dashboard
 *
 * Shared between:
 *   - backend/api (response serialization)
 *   - apps/admin  (dashboard table + detail panel)
 */

import type { OrderStatus } from './order.types'

// ─── Active Orders Table ───────────────────────────────────────────────────────

/**
 * One row in the admin active-orders table.
 * Covers AC1, AC2, AC3.
 */
export interface AdminOrderMonitoringRow {
  orderId: string
  status: Extract<OrderStatus, 'pending' | 'accepted' | 'picked_up' | 'payment_failed'>
  neighborhoodName: string
  /** Comma-separated merchant names for multi-merchant orders */
  merchantNames: string
  /** Driver first name + phone, or null if not yet assigned */
  driverDisplay: string | null
  /** Customer phone (masked PII — last four digits visible) */
  customerPhone: string
  createdAt: string       // ISO 8601
  /** Seconds elapsed since order creation */
  elapsedSeconds: number
  /** true when status=pending and elapsedSeconds > 600 (10 min) */
  isStuckPending: boolean
}

// ─── Order Timeline ────────────────────────────────────────────────────────────

/**
 * A single event in the order's status-change timeline.
 */
export interface AdminOrderTimelineEvent {
  fromStatus: OrderStatus | null
  toStatus: OrderStatus
  changedAt: string   // ISO 8601
}

/**
 * Full order timeline detail shown in the admin detail panel.
 * Covers AC4.
 */
export interface AdminOrderTimeline {
  orderId: string
  currentStatus: OrderStatus
  events: AdminOrderTimelineEvent[]
  /** Convenience milestones — null if the transition never occurred */
  createdAt: string
  acceptedAt: string | null
  pickedUpAt: string | null
  deliveredAt: string | null
  cancelledAt: string | null
}

// ─── Manual Intervention ──────────────────────────────────────────────────────

/**
 * Request body to mark an order step complete.
 * Covers AC5.
 */
export interface ManualOrderInterventionRequest {
  /** The status to advance the order to (must be a valid forward transition) */
  newStatus: 'accepted' | 'picked_up' | 'delivered'
  /** Required admin note — logged to audit trail */
  note: string
}

/**
 * Response after a successful manual intervention.
 */
export interface ManualOrderInterventionResponse {
  orderId: string
  previousStatus: OrderStatus
  newStatus: OrderStatus
  interventionId: string  // AuditLog.id for traceability
}
