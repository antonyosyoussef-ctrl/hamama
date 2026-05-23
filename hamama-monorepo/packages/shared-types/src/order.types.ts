import type { PaymentMethod } from './payment.types'

// ─── Story 4.4: Order Cancellation ────────────────────────────────────────────

export interface CancelOrderResponse {
  orderId: string
  status: 'cancelled'
}

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'picked_up'
  | 'delivered'
  | 'cancelled'
  | 'payment_failed'

export interface OrderItem {
  id: string
  productId: string
  merchantId: string
  quantity: number
  unitPrice: number
  productName: string
}

export interface Order {
  id: string
  status: OrderStatus
  customerId: string
  merchantIds: string[]       // multi-merchant cart — up to 3
  driverId?: string
  neighborhoodId: string      // REQUIRED — multi-tenancy key
  items: OrderItem[]
  totalAmount: number
  paymentMethod: PaymentMethod
  createdAt: string           // ISO 8601
  updatedAt: string           // ISO 8601
}
