/**
 * Merchant Order Types — Story 5.2: Two-Button Merchant Interface
 *
 * Types for the merchant's new/ready orders view.
 * Note: status uses 'ready' (matching the DB OrderStatus enum) not 'ready_for_pickup'.
 */

export interface MerchantOrderItem {
  name: string
  quantity: number
  price: number
}

export interface MerchantOrder {
  orderId: string
  customerPhone: string
  items: MerchantOrderItem[]
  createdAt: string // ISO 8601
  totalAmount: number
  status: 'pending' | 'accepted' | 'ready'
}

export interface MerchantOrdersResponse {
  data: MerchantOrder[]
}

export interface OrderActionResponse {
  data: { orderId: string; status: string }
}
