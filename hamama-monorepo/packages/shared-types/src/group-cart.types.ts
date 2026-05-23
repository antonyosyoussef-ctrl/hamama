/**
 * Group Cart Types — Story 11.3: Group Order — Shared Cart with Friends
 */

/** Status of a group cart session */
export type GroupCartStatus = 'open' | 'checked_out' | 'expired'

/** A participant in a group cart */
export interface GroupCartParticipant {
  userId: string
  phone: string  // masked last 4 digits
  joinedAt: string
  isCreator: boolean
}

/** An item in a group cart added by a participant */
export interface GroupCartItem {
  id: string
  addedById: string
  productId: string
  productName: string
  merchantId: string
  merchantName: string
  unitPrice: number
  quantity: number
}

/** Full group cart state returned by GET /group-cart/:token */
export interface GroupCartResponse {
  token: string
  status: GroupCartStatus
  creatorId: string
  participants: GroupCartParticipant[]
  items: GroupCartItem[]
  itemTotal: number
  deliveryFee: number
  grandTotal: number
  expiresAt: string
  orderId: string | null
}

/** Request body for POST /group-cart/:token/items */
export interface AddGroupCartItemRequest {
  productId: string
  quantity: number
}

/** Response after creating a group cart */
export interface CreateGroupCartResponse {
  token: string
  deepLink: string
  expiresAt: string
}

/** Response after joining a group cart */
export interface JoinGroupCartResponse {
  joined: boolean
  token: string
}

/** Response after adding/removing an item */
export interface GroupCartItemMutationResponse {
  groupCart: GroupCartResponse
}

/** Response after checkout */
export interface GroupCartCheckoutResponse {
  orderId: string
  totalAmount: number
  deliveryFee: number
  paymentMethod: string
}
