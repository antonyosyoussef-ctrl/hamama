/**
 * useCancelOrder — Story 4.4: Order Cancellation Before Merchant Acceptance
 *                  Story 12.6: Invalidate wallet after hamama_pay cancellation
 *
 * Mutation hook that calls POST /api/v1/orders/:orderId/cancel and
 * invalidates the order detail cache on success.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { cancelOrder } from '@hamama/api-client'
import { ORDER_KEYS, WALLET_KEYS } from '../constants/query-keys'

export function useCancelOrder(orderId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      const user = getAuth().currentUser
      if (!user) throw new Error('Not authenticated')
      const idToken = await user.getIdToken()
      return cancelOrder(idToken, orderId)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ORDER_KEYS.detail(orderId) })
      // Story 12.6: If the order was paid with Hamama Pay, the backend releases the reservation.
      // Invalidate wallet so the restored balance is reflected immediately.
      queryClient.invalidateQueries({ queryKey: WALLET_KEYS.me })
      queryClient.invalidateQueries({ queryKey: WALLET_KEYS.transactions })
    },
  })
}
