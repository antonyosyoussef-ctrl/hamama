/**
 * useCorporateCheckout — Story 12.4: B2B Corporate Catering
 *
 * Manages the validate → create flow for corporate catering orders.
 *
 * AC2: Bulk catering checkout with scheduled delivery.
 * AC3: On validate failure, surfaces per-rule Arabic violation messages.
 */
import { useMutation } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { validateCorporateOrder, createCorporateOrder } from '@hamama/api-client'
import type {
  CorporateCateringOrderRequest,
  CorporateCheckoutValidation,
  CorporateOrderResponse,
} from '@hamama/shared-types'

export const CORPORATE_VALIDATE_MUTATION_KEY = ['corporate', 'validate'] as const
export const CORPORATE_ORDER_MUTATION_KEY = ['corporate', 'order'] as const

export interface UseCorporateCheckoutReturn {
  validate: {
    mutate: (payload: CorporateCateringOrderRequest) => void
    mutateAsync: (payload: CorporateCateringOrderRequest) => Promise<CorporateCheckoutValidation>
    isPending: boolean
    data: CorporateCheckoutValidation | undefined
    reset: () => void
  }
  placeOrder: {
    mutate: (payload: CorporateCateringOrderRequest) => void
    mutateAsync: (payload: CorporateCateringOrderRequest) => Promise<CorporateOrderResponse>
    isPending: boolean
    data: CorporateOrderResponse | undefined
    error: Error | null
    reset: () => void
  }
}

export function useCorporateCheckout(): UseCorporateCheckoutReturn {
  const auth = getAuth()

  const validateMutation = useMutation({
    mutationKey: CORPORATE_VALIDATE_MUTATION_KEY,
    mutationFn: async (payload: CorporateCateringOrderRequest) => {
      const idToken = await auth.currentUser!.getIdToken()
      return validateCorporateOrder(idToken, payload)
    },
  })

  const orderMutation = useMutation({
    mutationKey: CORPORATE_ORDER_MUTATION_KEY,
    mutationFn: async (payload: CorporateCateringOrderRequest) => {
      const idToken = await auth.currentUser!.getIdToken()
      return createCorporateOrder(idToken, payload)
    },
  })

  return {
    validate: {
      mutate: validateMutation.mutate,
      mutateAsync: validateMutation.mutateAsync,
      isPending: validateMutation.isPending,
      data: validateMutation.data,
      reset: validateMutation.reset,
    },
    placeOrder: {
      mutate: orderMutation.mutate,
      mutateAsync: orderMutation.mutateAsync,
      isPending: orderMutation.isPending,
      data: orderMutation.data,
      error: orderMutation.error as Error | null,
      reset: orderMutation.reset,
    },
  }
}
