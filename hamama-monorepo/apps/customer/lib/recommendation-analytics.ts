import type { RecommendationAnalyticsPayload } from '@hamama/shared-types'

export type RecommendationAnalyticsEvent = 'recommendation_viewed' | 'recommendation_added_to_cart'
export type RecommendationAnalyticsProperties = Record<string, string>

export interface RecommendationAnalyticsClient {
  capture: (event: string, properties?: RecommendationAnalyticsProperties) => void
}

export function buildRecommendationAnalyticsPayload(
  payload: RecommendationAnalyticsPayload,
): RecommendationAnalyticsProperties {
  return {
    customerId: payload.customerId,
    productId: payload.productId,
    merchantId: payload.merchantId,
    neighborhoodId: payload.neighborhoodId,
    recommendationSource: payload.recommendationSource,
    recommendationMode: payload.recommendationMode,
  }
}

export function captureRecommendationEvent(
  client: RecommendationAnalyticsClient | null | undefined,
  event: RecommendationAnalyticsEvent,
  payload: RecommendationAnalyticsPayload,
): void {
  try {
    client?.capture(event, buildRecommendationAnalyticsPayload(payload))
  } catch {
    // Analytics must never block cart actions or rendering.
  }
}