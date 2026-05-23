/**
 * useCategoryProducts — Story 3.5 AC2/AC7
 *
 * TanStack Query hook for fetching products by category within a neighborhood.
 * Gets idToken from Firebase auth and neighborhoodId from Zustand location store.
 */
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { getProductsByCategory, type CategoryProductsResponse } from '@hamama/api-client'
import { useLocationStore } from '../stores/location.store'
import { PRODUCT_KEYS, PRODUCT_VISIBILITY_REFRESH_MS } from '../constants/query-keys'

export function useCategoryProducts(category: string) {
  const neighborhoodId = useLocationStore((s) => s.neighborhoodId)

  const query = useQuery<CategoryProductsResponse>({
    queryKey: PRODUCT_KEYS.byCategory(neighborhoodId ?? '', category),
    queryFn: async () => {
      const auth = getAuth()
      const idToken = await auth.currentUser!.getIdToken()
      return getProductsByCategory(idToken, neighborhoodId!, category)
    },
    enabled: !!category && !!neighborhoodId,
    staleTime: PRODUCT_VISIBILITY_REFRESH_MS,
    refetchInterval: PRODUCT_VISIBILITY_REFRESH_MS,
    gcTime: 5 * 60_000,
  })

  return {
    data: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
  }
}
