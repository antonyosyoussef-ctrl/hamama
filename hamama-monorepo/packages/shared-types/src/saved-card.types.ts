/**
 * Saved card types — Story 13-3: Meeza Card & Saved Card Payments
 */

export type CardType = 'meeza' | 'visa' | 'mastercard'

export interface SavedCard {
  id: string
  last4: string
  cardType: CardType
  expiryMM: string
  expiryYY: string
  isDefault: boolean
}

export interface GetSavedCardsResponse {
  cards: SavedCard[]
}

export interface InitiateCardPaymentRequest {
  orderId: string
  saveCard?: boolean
}

export interface InitiateCardPaymentResponse {
  iframeUrl: string
  paymobOrderId: number
}

export interface ChargeSavedCardRequest {
  orderId: string
  savedCardId: string
}

export interface ChargeSavedCardResponse {
  status: 'success' | 'pending' | 'failed'
  transactionId?: string
}
