/**
 * useRecipes — Story 12.2: Recipe-to-Cart Bundles
 *
 * Fetches the active recipe list for the current neighborhood.
 */
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { getRecipes } from '@hamama/api-client'
import type { RecipesResponse } from '@hamama/shared-types'
import { useLocationStore } from '../stores/location.store'
import { PRODUCT_VISIBILITY_REFRESH_MS, RECIPE_KEYS } from '../constants/query-keys'

export function useRecipes() {
  const neighborhoodId = useLocationStore((s) => s.neighborhoodId)

  const query = useQuery<RecipesResponse>({
    queryKey: RECIPE_KEYS.list(neighborhoodId ?? ''),
    queryFn: async () => {
      const auth = getAuth()
      const idToken = await auth.currentUser!.getIdToken()
      return getRecipes(idToken, neighborhoodId!)
    },
    enabled: !!neighborhoodId,
    staleTime: PRODUCT_VISIBILITY_REFRESH_MS,
    gcTime: 5 * 60_000,
  })

  return {
    recipes: query.data?.recipes ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  }
}
