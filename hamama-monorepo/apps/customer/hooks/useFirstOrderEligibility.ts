/**
 * useFirstOrderEligibility — Story 4.1 AC4
 *
 * Checks if the customer is eligible for the first-order coupon (free delivery).
 * Uses React Query to fetch from GET /api/v1/customers/me/first-order-eligible.
 */
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { checkFirstOrderEligible } from '@hamama/api-client'
import { ORDER_KEYS } from '../constants/query-keys'

export function useFirstOrderEligibility() {
  const query = useQuery({
    queryKey: ORDER_KEYS.firstOrderEligible,
    queryFn: async () => {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) throw new Error('Not authenticated')
      const idToken = await user.getIdToken()
      return checkFirstOrderEligible(idToken)
    },
    staleTime: 5 * 60 * 1000, // 5 minutes cache
  })

  return {
    isFirstOrder: query.data?.eligible ?? false,
    isLoading: query.isLoading,
  }
}
