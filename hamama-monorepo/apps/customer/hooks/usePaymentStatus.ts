/**
 * usePaymentStatus — Story 4.3 AC1/AC4
 *
 * TanStack Query polling hook for payment status.
 * Polls every 3 seconds while status is 'pending_payment'.
 * Stops polling on 'payment_confirmed' or 'payment_failed'.
 */
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { getPaymentStatus } from '@hamama/api-client'
import type { PaymentStatusResponse } from '@hamama/shared-types'

const PAYMENT_STATUS_KEYS = {
  detail: (orderId: string) => ['payment-status', orderId] as const,
}

export function usePaymentStatus(orderId: string | null, enabled = false) {
  return useQuery<PaymentStatusResponse>({
    queryKey: PAYMENT_STATUS_KEYS.detail(orderId ?? ''),
    queryFn: async () => {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) throw new Error('Not authenticated')
      const idToken = await user.getIdToken()
      return getPaymentStatus(idToken, orderId!)
    },
    enabled: enabled && !!orderId,
    refetchInterval: (query) => {
      const status = query.state.data?.paymentStatus
      // Stop polling once payment is confirmed or failed
      if (status === 'payment_confirmed' || status === 'payment_failed') {
        return false
      }
      // Poll every 3 seconds while pending
      return 3000
    },
  })
}
