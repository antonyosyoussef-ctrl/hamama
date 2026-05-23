import type { ProductSummary } from './product.types'

export type RecommendationMode = 'personalized' | 'fallback'

export type RecommendationSource =
  | 'purchase_history'
  | 'reorder_timing'
  | 'flash_deal'
  | 'neighborhood_bestseller'

export interface RecommendationFlashDealSummary {
  dealId: string
  discountPercent: number
  dealPrice: number
  expiresAt: string
}

export interface RecommendedProduct extends ProductSummary {
  recommendationSource: RecommendationSource
  recommendationReason: string
  score: number
  flashDeal?: RecommendationFlashDealSummary
}

export interface RecommendationsResponse {
  mode: RecommendationMode
  products: RecommendedProduct[]
  total: number
}

export interface RecommendationAnalyticsPayload {
  customerId: string
  productId: string
  merchantId: string
  neighborhoodId: string
  recommendationSource: RecommendationSource
  recommendationMode: RecommendationMode
}