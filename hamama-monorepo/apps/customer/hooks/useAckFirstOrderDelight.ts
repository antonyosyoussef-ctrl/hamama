/**
 * useAckFirstOrderDelight — Story 7.4 AC2
 *
 * TanStack Query mutation hook that marks the first-order delight animation
 * as acknowledged on the server (lifetime flag — prevents replay).
 */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { ackFirstOrderDelight } from '@hamama/api-client'
import { ORDER_KEYS } from '../constants/query-keys'

export function useAckFirstOrderDelight(orderId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) throw new Error('Not authenticated')
      const idToken = await user.getIdToken()
      return ackFirstOrderDelight(idToken, orderId)
    },
    onSuccess: () => {
      // Invalidate order detail so firstOrderDelight is no longer returned
      void queryClient.invalidateQueries({ queryKey: ORDER_KEYS.detail(orderId) })
    },
  })
}
