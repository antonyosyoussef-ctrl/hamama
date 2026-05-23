// ─── Scheduled & Recurring Orders ─ Story 11.2 ──────────────────────────────

import type { PaymentMethod } from './payment.types'

export type ScheduledOrderStatus = 'pending' | 'triggered' | 'cancelled'

export interface ScheduledOrderItem {
  productId: string
  merchantId: string
  quantity: number
  unitPrice: number
  productName: string
}

export interface CreateScheduledOrderRequest {
  items: ScheduledOrderItem[]
  deliveryAddressId: string
  paymentMethod: PaymentMethod
  neighborhoodId: string
  /** ISO 8601 — must be at least 1 hour and at most 7 days in the future */
  scheduledFor: string
  /** When true, order repeats every week at the same time/day */
  isRecurring: boolean
}

export interface ScheduledOrderResponse {
  id: string
  status: ScheduledOrderStatus
  scheduledFor: string   // ISO 8601
  isRecurring: boolean
  recurringDayOfWeek: number | null  // 0=Sun … 6=Sat
  paymentMethod: PaymentMethod
  items: ScheduledOrderItem[]
  triggeredOrderId: string | null
  createdAt: string
  updatedAt: string
}

export interface UpdateScheduledOrderRequest {
  /** ISO 8601 — must be at least 1 hour ahead of now */
  scheduledFor: string
}

export interface CancelScheduledOrderResponse {
  id: string
  status: 'cancelled'
}
