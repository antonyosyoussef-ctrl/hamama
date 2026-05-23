import { useCallback } from 'react'
import { getAuth } from 'firebase/auth'
import { usePostHog } from 'posthog-react-native'
import type { RecommendationMode, RecommendedProduct } from '@hamama/shared-types'
import {
  captureRecommendationEvent,
  type RecommendationAnalyticsEvent,
  type RecommendationAnalyticsProperties,
} from '../lib/recommendation-analytics'

export function useRecommendationAnalytics(
  neighborhoodId: string | null | undefined,
  recommendationMode: RecommendationMode | null | undefined,
) {
  const posthog = usePostHog()

  const track = useCallback(
    (event: RecommendationAnalyticsEvent, product: RecommendedProduct) => {
      const customerId = getAuth().currentUser?.uid
      if (!customerId || !neighborhoodId || !recommendationMode) return

      captureRecommendationEvent(
        posthog
          ? {
              capture: (eventName: string, properties?: RecommendationAnalyticsProperties) => {
                posthog.capture(eventName, properties)
              },
            }
          : null,
        event,
        {
          customerId,
          productId: product.id,
          merchantId: product.merchantId,
          neighborhoodId,
          recommendationSource: product.recommendationSource,
          recommendationMode,
        },
      )
    },
    [neighborhoodId, posthog, recommendationMode],
  )

  return {
    trackRecommendationViewed: useCallback(
      (product: RecommendedProduct) => track('recommendation_viewed', product),
      [track],
    ),
    trackRecommendationAddedToCart: useCallback(
      (product: RecommendedProduct) => track('recommendation_added_to_cart', product),
      [track],
    ),
  }
}