export type PaymentStatus = 'pending_cash' | 'cash_collected' | 'pending_payment' | 'payment_confirmed' | 'payment_failed' | null

export interface CashCollectionInfo {
  required: boolean
  amountDue: number
}

export interface ConfirmCashDeliveryRequest {
  cashCollectedAmount: number
}

export interface ConfirmCashDeliveryResponse {
  orderId: string
  status: 'delivered'
  paymentStatus: 'cash_collected'
  cashCollectedAmount: number
  cashDiscrepancy: boolean
}
