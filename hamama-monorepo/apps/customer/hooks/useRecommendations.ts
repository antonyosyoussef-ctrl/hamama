import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { getRecommendations } from '@hamama/api-client'
import type { RecommendationsResponse } from '@hamama/shared-types'
import { useLocationStore } from '../stores/location.store'
import { PRODUCT_VISIBILITY_REFRESH_MS, RECOMMENDATION_KEYS } from '../constants/query-keys'

export function useRecommendations(limit = 10) {
  const neighborhoodId = useLocationStore((s) => s.neighborhoodId)

  const query = useQuery<RecommendationsResponse>({
    queryKey: RECOMMENDATION_KEYS.products(neighborhoodId ?? ''),
    queryFn: async () => {
      const auth = getAuth()
      const idToken = await auth.currentUser!.getIdToken()
      return getRecommendations(idToken, neighborhoodId!, limit)
    },
    enabled: !!neighborhoodId,
    staleTime: PRODUCT_VISIBILITY_REFRESH_MS,
    refetchInterval: PRODUCT_VISIBILITY_REFRESH_MS,
    gcTime: 5 * 60_000,
  })

  return {
    data: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  }
}