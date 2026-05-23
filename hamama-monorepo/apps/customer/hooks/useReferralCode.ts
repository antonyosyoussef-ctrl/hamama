/**
 * useReferralCode — Story 7.3 AC1
 *
 * Fetches (or creates) the authenticated customer's referral code
 * from GET /api/v1/referrals/me/code.
 */
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { getReferralCode } from '@hamama/api-client'

export const REFERRAL_KEYS = {
  code: ['referral', 'code'] as const,
  rewards: ['referral', 'rewards'] as const,
}

export function useReferralCode() {
  const query = useQuery({
    queryKey: REFERRAL_KEYS.code,
    queryFn: async () => {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) throw new Error('Not authenticated')
      const idToken = await user.getIdToken()
      return getReferralCode(idToken)
    },
    staleTime: 60 * 60 * 1000, // 1 hour — code rarely changes
  })

  return {
    code: query.data?.code ?? null,
    shareUrl: query.data?.shareUrl ?? null,
    isLoading: query.isLoading,
    error: query.error,
  }
}
