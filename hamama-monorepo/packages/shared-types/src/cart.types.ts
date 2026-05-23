/**
 * Cart Types — Story 3.6 AC6
 *
 * Types for cart validation request/response between
 * customer app and backend API.
 */

export interface CartValidationRequest {
  items: Array<{
    productId: string
    merchantId: string
    quantity: number
  }>
  neighborhoodId: string
}

export interface CartValidationResponse {
  valid: boolean
  unavailableItems: Array<{
    productId: string
    productName: string
    reason: 'out_of_stock' | 'merchant_inactive'
  }>
}
