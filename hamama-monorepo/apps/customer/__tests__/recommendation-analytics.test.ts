import {
  buildRecommendationAnalyticsPayload,
  captureRecommendationEvent,
} from '../lib/recommendation-analytics'
import type { RecommendationAnalyticsPayload } from '@hamama/shared-types'

const payload: RecommendationAnalyticsPayload = {
  customerId: 'cust-1',
  productId: 'prod-1',
  merchantId: 'merchant-1',
  neighborhoodId: 'hood-1',
  recommendationSource: 'purchase_history',
  recommendationMode: 'personalized',
}

describe('recommendation analytics', () => {
  it('keeps only privacy-safe recommendation payload fields', () => {
    const unsafePayload = {
      ...payload,
      phone: '01012345678',
      exactAddress: '5 Test Street',
      paymentData: '4111111111111111',
      orderTotal: 250,
    } as RecommendationAnalyticsPayload

    expect(buildRecommendationAnalyticsPayload(unsafePayload)).toEqual(payload)
  })

  it('captures sanitized events', () => {
    const client = { capture: jest.fn() }

    captureRecommendationEvent(client, 'recommendation_viewed', payload)

    expect(client.capture).toHaveBeenCalledWith('recommendation_viewed', payload)
  })

  it('does not throw when analytics capture fails', () => {
    const client = { capture: jest.fn(() => { throw new Error('offline') }) }

    expect(() => captureRecommendationEvent(client, 'recommendation_added_to_cart', payload)).not.toThrow()
  })
})