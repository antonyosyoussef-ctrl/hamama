/**
 * useReferralRewards — Story 7.3 AC4
 *
 * Fetches the authenticated customer's earned referral rewards
 * from GET /api/v1/referrals/me/rewards.
 */
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { getReferralRewards } from '@hamama/api-client'
import { REFERRAL_KEYS } from './useReferralCode'

export function useReferralRewards() {
  const query = useQuery({
    queryKey: REFERRAL_KEYS.rewards,
    queryFn: async () => {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) throw new Error('Not authenticated')
      const idToken = await user.getIdToken()
      return getReferralRewards(idToken)
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  })

  return {
    totalEarned: query.data?.totalEarned ?? 0,
    rewards: query.data?.rewards ?? [],
    isLoading: query.isLoading,
  }
}
