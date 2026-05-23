/**
 * useProductSearch — Story 3.4 AC1/AC2/AC3
 *
 * TanStack Query hook for searching products by name within a neighborhood.
 * Uses debounced query from useDebounce hook.
 * Gets idToken from Firebase auth and neighborhoodId from Zustand location store.
 */
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { searchProducts, type SearchProductsResponse } from '@hamama/api-client'
import { useLocationStore } from '../stores/location.store'
import { PRODUCT_KEYS, PRODUCT_VISIBILITY_REFRESH_MS } from '../constants/query-keys'

interface UseProductSearchOptions {
  enabled?: boolean
}

export function useProductSearch(debouncedQuery: string, options: UseProductSearchOptions = {}) {
  const neighborhoodId = useLocationStore((s) => s.neighborhoodId)
  const trimmedQuery = debouncedQuery.trim()

  const query = useQuery<SearchProductsResponse>({
    queryKey: PRODUCT_KEYS.search(neighborhoodId ?? '', trimmedQuery),
    queryFn: async () => {
      const auth = getAuth()
      const idToken = await auth.currentUser!.getIdToken()
      return searchProducts(idToken, neighborhoodId!, trimmedQuery)
    },
    enabled: options.enabled !== false && trimmedQuery.length >= 1 && !!neighborhoodId,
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
