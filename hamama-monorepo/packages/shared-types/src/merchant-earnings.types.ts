/**
 * Merchant Earnings Types — Story 8.1: Merchant Earnings Dashboard
 */

/** Period granularity for merchant earnings queries */
export type MerchantEarningsPeriod = 'today' | 'week' | 'month'

/** Aggregated financial summary for a specific earnings period */
export interface MerchantEarningsSummary {
  completedOrders: number
  grossSalesEGP: number        // sum of order totalAmount values
  platformFeeEGP: number       // Hamama commission deducted (10% of gross)
  netEarningsEGP: number       // grossSalesEGP - platformFeeEGP
  currency: 'EGP'
}

/** Single completed order row shown in the merchant earnings list */
export interface MerchantCompletedOrder {
  orderId: string
  customerFirstName: string    // first name only for privacy
  itemCount: number
  orderTotalEGP: number
  deliveredAt: string          // ISO 8601
}

/** Item breakdown inside a completed order detail */
export interface MerchantOrderDetailItem {
  productName: string
  quantity: number
  unitPriceEGP: number
  lineTotalEGP: number
}

/** Full detail for a single completed order */
export interface MerchantOrderDetail {
  orderId: string
  items: MerchantOrderDetailItem[]
  grossOrderEGP: number
  deliveryFeeEGP: number       // customer-paid delivery fee (merchant visibility)
  platformFeeEGP: number       // 10% Hamama commission on merchant's items
  netEarningEGP: number        // grossOrderEGP - platformFeeEGP
  deliveredAt: string          // ISO 8601
}

/** Response shape for GET /api/v1/merchant/earnings */
export interface MerchantEarningsResponse {
  summary: MerchantEarningsSummary
  orders: MerchantCompletedOrder[]
  period: MerchantEarningsPeriod
  page: number
  pageSize: number
  totalOrders: number
}
