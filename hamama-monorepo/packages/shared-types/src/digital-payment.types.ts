/**
 * Digital Payment Types — Story 4.3
 *
 * Types for Vodafone Cash & InstaPay payments via Paymob gateway.
 */

export interface InitiatePaymentRequest {
  orderId: string
  paymentMethod: 'vodafone_cash' | 'instapay'
}

export interface InitiatePaymentResponse {
  orderId: string
  paymentMethod: 'vodafone_cash' | 'instapay'
  paymobOrderId: string
  paymentToken: string
  redirectUrl?: string
  iframeId?: string
}

export interface PaymentWebhookPayload {
  type: string
  obj: {
    id: number
    order: { id: number }
    success: boolean
    amount_cents: number
    source_data: {
      type: string
      sub_type: string
      pan?: string
    }
    data: {
      txn_response_code?: string
      transaction_no?: string
    }
  }
}

export interface PaymentStatusResponse {
  orderId: string
  paymentStatus: 'pending_payment' | 'payment_confirmed' | 'payment_failed'
  paymentMethod: 'vodafone_cash' | 'instapay'
}
