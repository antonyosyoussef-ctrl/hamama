/**
 * Reorder types — Story 3.3: Home Screen Reorder Shortcut
 * Extended in Story 3.7: One-Tap Reorder from Order History
 */

export interface LastOrderSummary {
  orderId: string
  itemCount: number
  totalAmount: number
  createdAt: string // ISO 8601
}

export interface LastOrderDetail {
  orderId: string
  items: ReorderItem[]
  totalAmount: number
  createdAt: string // ISO 8601
}

export interface ReorderItem {
  productId: string
  productName: string
  merchantId: string
  merchantName: string
  quantity: number
  unitPrice: number
}

export interface ReorderResponse {
  addedItems: ReorderItem[]
  excludedItems: ExcludedReorderItem[]
  substitutedMerchants: MerchantSubstitution[]
}

export interface ExcludedReorderItem {
  productId: string
  productName: string
  reason: 'out_of_stock' | 'merchant_inactive' | 'product_deleted'
}

export interface MerchantSubstitution {
  productId: string
  originalMerchantId: string
  originalMerchantName: string
  newMerchantId: string
  newMerchantName: string
}
