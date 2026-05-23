/**
 * useRecipeMapping — Story 12.2: Recipe-to-Cart Bundles
 *
 * Mutation hook to map a recipe's ingredients to available neighborhood products.
 */
import { useMutation } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { mapRecipe } from '@hamama/api-client'
import type { RecipeMappingResult } from '@hamama/shared-types'
import { useLocationStore } from '../stores/location.store'

export function useRecipeMapping() {
  const neighborhoodId = useLocationStore((s) => s.neighborhoodId)

  const mutation = useMutation<RecipeMappingResult, Error, { recipeId: string }>({
    mutationFn: async ({ recipeId }) => {
      const auth = getAuth()
      const idToken = await auth.currentUser!.getIdToken()
      return mapRecipe(idToken, recipeId, neighborhoodId!)
    },
  })

  return {
    mapRecipe: mutation.mutate,
    mapRecipeAsync: mutation.mutateAsync,
    result: mutation.data,
    isPending: mutation.isPending,
    isError: mutation.isError,
    error: mutation.error,
    reset: mutation.reset,
  }
}
