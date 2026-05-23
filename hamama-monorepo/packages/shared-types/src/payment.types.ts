export type PaymentMethod = 'cash_on_delivery' | 'vodafone_cash' | 'instapay' | 'hamama_pay' | 'international_card'

/** Story 14-1: Result of an international card payment — stored on the Order */
export interface CardPaymentResult {
  paymobTransactionId: string
  maskedCard: string
  cardBrand: 'visa' | 'mastercard' | 'other'
}

/** Story 14-1: Response from POST /payments/intl-card/initiate */
export interface InternationalCardPaymentInitResponse {
  paymentToken: string
  iframeUrl: string
}
