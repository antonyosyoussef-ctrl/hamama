export interface Customer {
  id: string
  fullName: string
  phoneNumber: string
  neighborhoodId: string
  savedAddresses: CustomerAddress[]
  isSenior: boolean                 // Story 7.5 AC1
  trustedContactPhone?: string      // Story 7.5 AC2 — masked display (e.g. '010****5678')
  createdAt: string   // ISO 8601
  updatedAt: string   // ISO 8601
}

// ─── Story 7.5: Senior Profile Settings ──────────────────────────────────────

/**
 * Settings payload for updating senior profile (PATCH /api/v1/customers/me/profile).
 * When trustedContactPhone is null the existing trusted phone is removed.
 */
export interface UpdateSeniorProfileRequest {
  isSenior: boolean
  /** Egyptian mobile number in local format (01x-xxxx-xxxx) or null to remove */
  trustedContactPhone?: string | null
}

export interface UpdateSeniorProfileResponse {
  saved: boolean
  isSenior: boolean
  /** Masked trusted phone for display; null when not set */
  trustedContactPhoneMasked: string | null
}

export interface CustomerAddress {
  id: string
  customerId: string
  neighborhoodId: string
  lat: number
  lng: number
  label?: string      // e.g., "المنزل", "العمل" — nullable
  isDefault: boolean
  createdAt?: string  // ISO 8601
}

export interface DeleteAddressResponse {
  deleted: boolean
}
