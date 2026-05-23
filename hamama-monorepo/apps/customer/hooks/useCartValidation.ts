/**
 * useCartValidation — Story 3.6 AC6/AC9
 *
 * Hook for on-demand cart validation before checkout.
 * Uses TanStack Query useMutation (not useQuery — point action).
 */
import { useMutation } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { validateCart } from '@hamama/api-client'
import { useCartStore } from '../stores/cart.store'
import { useLocationStore } from '../stores/location.store'
import type { CartValidationResponse } from '@hamama/shared-types'

export function useCartValidation() {
  const items = useCartStore((s) => s.items)
  const neighborhoodId = useLocationStore((s) => s.neighborhoodId)

  const mutation = useMutation<CartValidationResponse, Error>({
    mutationFn: async () => {
      const auth = getAuth()
      const idToken = await auth.currentUser!.getIdToken()

      return validateCart(idToken, {
        items: items.map((item) => ({
          productId: item.productId,
          merchantId: item.merchantId,
          quantity: item.quantity,
        })),
        neighborhoodId: neighborhoodId!,
      })
    },
  })

  return {
    validate: mutation.mutate,
    validateAsync: mutation.mutateAsync,
    isValidating: mutation.isPending,
    validationResult: mutation.data ?? null,
    error: mutation.error,
    reset: mutation.reset,
  }
}
