// Story 6.3: Delivery Photo Confirmation

/**
 * Response returned to the driver after a successful delivery confirmation.
 * The delivery photo is stored privately; drivers never receive the signed URL.
 */
export interface DeliveryConfirmationResponse {
  orderId: string
  status: 'delivered'
  deliveredAt: string  // ISO 8601
}

/**
 * Admin-only response for viewing a delivery photo via a time-limited signed URL.
 * Only accessible through AdminGuard-protected endpoints.
 */
export interface AdminDeliveryPhotoResponse {
  orderId: string
  signedUrl: string | null   // null when no photo on record
  expiresAt: string | null   // ISO 8601; null when signedUrl is null
}
