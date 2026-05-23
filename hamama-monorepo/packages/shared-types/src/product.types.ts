/**
 * Product types — Story 3.3: Home Screen Product Discovery
 */
import type { MerchantRatingSummary } from './merchant.types'

export type ProductCategory = 'grocery' | 'dairy' | 'pharmacy' | 'produce' | 'meals'

export interface ProductSummary {
  id: string
  name: string
  category: ProductCategory
  price: number
  merchantId: string
  merchantName: string
  merchantPhotoUrl?: string
  isAvailable: boolean
  neighborhoodId: string
  /** Story 7.6: Optional merchant rating summary. Absent until ratings exist. */
  ratingSummary?: MerchantRatingSummary
  /**
   * Story 12.7: Dark Store Pilot Fulfillment.
   * 'merchant' (default) | 'hamama_dark_store'.
   * Absent for regular merchant products (backwards-compatible).
   */
  fulfillmentSource?: 'merchant' | 'hamama_dark_store'
  /** Story 12.7: ID of the dark store fulfilling this product. Absent for merchant products. */
  darkStoreId?: string
  /** Story 12.7: Estimated fulfillment minutes for dark-store products. */
  etaMinutes?: number
  /** Story 12.7: Arabic display name of the dark store. */
  darkStoreNameAr?: string
}

export interface PopularProductsResponse {
  products: ProductSummary[]
  total: number
}

/**
 * Story 3.4: Product Search types
 */
export interface SearchProductsQuery {
  q: string
  neighborhoodId: string
  limit?: number
}

export interface SearchProductsResponse {
  products: ProductSummary[]
  total: number
  query: string
}

/**
 * Story 3.5: Category Browsing types
 */
export interface CategoryProductsQuery {
  category: string
  neighborhoodId: string
  limit?: number
}

export interface CategoryProductsResponse {
  products: ProductSummary[]
  total: number
  category: string
}

/**
 * Story 5.5: Merchant inventory management
 */
export interface MerchantInventoryProduct {
  id: string
  name: string
  category: string
  price: number
  isAvailable: boolean
  neighborhoodId: string
  photoUrl: string | null
  updatedAt: string
}

export interface MerchantInventoryResponse {
  products: MerchantInventoryProduct[]
  total: number
}

export interface UpdateProductAvailabilityRequest {
  isAvailable: boolean
}

export interface UpdateProductAvailabilityResponse {
  productId: string
  isAvailable: boolean
}
