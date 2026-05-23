/**
 * useOrderDetail — Story 4.2 AC4
 *
 * TanStack Query hook for fetching a single order detail with COD info.
 */
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { getOrderDetail } from '@hamama/api-client'
import { ORDER_KEYS } from '../constants/query-keys'
import type { OrderDetailResponse } from '@hamama/shared-types'

export function useOrderDetail(orderId: string | undefined) {
  return useQuery<OrderDetailResponse>({
    queryKey: ORDER_KEYS.detail(orderId ?? ''),
    queryFn: async () => {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) throw new Error('Not authenticated')
      const idToken = await user.getIdToken()
      return getOrderDetail(idToken, orderId!)
    },
    enabled: !!orderId,
  })
}
