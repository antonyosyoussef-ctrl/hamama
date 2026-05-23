import type { PaymentMethod } from './payment.types'

export interface CreateOrderRequest {
  items: CreateOrderItem[]
  deliveryAddressId: string
  paymentMethod: PaymentMethod
  neighborhoodId: string
  /** Story 11.4: Whether to redeem available loyalty points at checkout */
  redeemPoints?: boolean
}

export interface CreateOrderItem {
  productId: string
  merchantId: string
  quantity: number
  unitPrice: number
}

export interface CreateOrderResponse {
  orderId: string
  status: 'pending'
  paymentMethod: PaymentMethod
  totalAmount: number
  deliveryFee: number
  estimatedDeliveryMinutes: {
    min: number
    max: number
  }
  firstOrderCouponApplied: boolean
  referralDiscountApplied: boolean   // Story 7.3: referral 15 EGP discount
  referralDiscountEGP: number        // Story 7.3: discount amount (0 if not applied)
  subscriptionDiscountApplied: boolean // Story 11.1: Hamama Plus 10% discount
  subscriptionDiscountEGP: number      // Story 11.1: discount amount (0 if not applied)
  loyaltyDiscountApplied: boolean      // Story 11.4: loyalty points discount
  loyaltyDiscountEGP: number           // Story 11.4: discount amount (0 if not applied)
  loyaltyPointsRedeemed: number        // Story 11.4: points consumed (0 if not applied)
  /** Story 11.5: product IDs whose flash deal was still active at checkout */
  flashDealAppliedProductIds: string[]
  /** Story 11.5: product IDs whose flash deal expired before checkout (original price used) */
  flashDealExpiredProductIds: string[]
  cashAmountDue: number | null
  paymentToken?: string
  paymobOrderId?: string
}

export interface FirstOrderEligibilityResponse {
  eligible: boolean
}
