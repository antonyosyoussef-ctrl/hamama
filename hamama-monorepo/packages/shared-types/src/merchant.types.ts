export type MerchantStatus = 'pending' | 'active' | 'suspended' | 'inactive'

/**
 * Story 7.6: Merchant public rating summary.
 * averageRating is null and displayLabel is set when reviewCount < 5.
 */
export interface MerchantRatingSummary {
  averageRating: number | null
  reviewCount: number
  displayLabel: string | null
}

export interface Merchant {
  id: string
  name: string
  status: MerchantStatus
  neighborhoodId: string
  ownerId: string
  phoneNumber: string
  address: string
  categories: string[]
  createdAt: string   // ISO 8601
  updatedAt: string   // ISO 8601
}
