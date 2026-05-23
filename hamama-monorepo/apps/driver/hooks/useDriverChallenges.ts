/**
 * useDriverChallenges — Story 14-2: Driver Earnings Gamification Challenges
 *
 * TanStack Query hook that fetches the current driver's challenge progress.
 * Refetches every 30 seconds as per AC4 (progress updates within 30 seconds).
 */
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import * as Sentry from '@sentry/react-native'
import { getDriverChallenges } from '@hamama/api-client'
import type { DriverChallengesSummary } from '@hamama/shared-types'

const CHALLENGES_QUERY_KEY = ['driver', 'challenges'] as const
const REFETCH_INTERVAL_MS = 30_000

async function fetchChallenges(): Promise<DriverChallengesSummary> {
  const auth = getAuth()
  const idToken = await auth.currentUser?.getIdToken()
  if (!idToken) throw new Error('جلسة منتهية — افتح التطبيق من جديد')
  return getDriverChallenges(idToken)
}

export function useDriverChallenges() {
  return useQuery<DriverChallengesSummary, Error>({
    queryKey: CHALLENGES_QUERY_KEY,
    queryFn: fetchChallenges,
    refetchInterval: REFETCH_INTERVAL_MS,
    retry: 1,
    meta: {
      onError: (err: Error) => Sentry.captureException(err),
    },
  })
}
