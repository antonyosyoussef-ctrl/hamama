/**
 * useCallDriver — Story 7.1 AC2
 *
 * Fetches masked call info from backend when the customer taps 'اتصل بالسائق'.
 * Uses lazy query (enabled:false + refetch) to avoid fetching on mount.
 * Never exposes driver's real phone number.
 */
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { getCallDriverInfo } from '@hamama/api-client'
import type { CallDriverResponse } from '@hamama/shared-types'

export function useCallDriver(orderId: string | undefined) {
  return useQuery<CallDriverResponse>({
    queryKey: ['call-driver', orderId ?? ''],
    queryFn: async () => {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) throw new Error('Not authenticated')
      const idToken = await user.getIdToken()
      return getCallDriverInfo(idToken, orderId!)
    },
    enabled: false, // only fetched on explicit refetch()
    staleTime: 60_000, // cache for 1 min; driver assignment rarely changes mid-delivery
    retry: 1,
  })
}
