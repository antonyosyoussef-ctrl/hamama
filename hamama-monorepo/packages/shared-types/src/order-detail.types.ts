import type { OrderStatus } from './order.types'
import type { PaymentMethod } from './payment.types'
import type { CashCollectionInfo } from './cod.types'
import type { FirstOrderDelightInfo } from './delight.types'

export interface OrderDetailItem {
  productId: string
  productName: string
  merchantId: string
  merchantName: string
  quantity: number
  unitPrice: number
}

/** Delivery coordinates included in order detail — Story 13-1. */
export interface OrderDeliveryAddress {
  lat: number
  lng: number
  label?: string
}

export interface OrderDetailResponse {
  id: string
  status: OrderStatus
  paymentMethod: PaymentMethod
  totalAmount: number
  deliveryFee: number
  createdAt: string
  updatedAt: string
  items: OrderDetailItem[]
  cashCollection: CashCollectionInfo
  /** Story 7.4: present only for first delivered order before animation is acknowledged */
  firstOrderDelight?: FirstOrderDelightInfo
  /** Story 13-1: delivery address coordinates for live map. Null when no address on file. */
  deliveryAddress?: OrderDeliveryAddress | null
}
