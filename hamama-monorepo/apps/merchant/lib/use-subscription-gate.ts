/**
 * useSubscriptionGate — Story 8.4: 7-Day Trial Expiry Alert & Subscription Gate
 *
 * Polls GET /merchant/subscription every 30 s to keep gate state fresh.
 * Provides:
 *   - isExpired: boolean — paywall should be shown
 *   - gateReason: 'trial_expired' | 'subscription_expired' | null
 *   - trialWarningState: 'none' | 'yellow' | 'red'
 *   - daysRemaining: number | null
 *   - refresh(): manually re-fetch (e.g. after payment)
 *
 * AC5: calling refresh() after admin/payment activation lifts the gate immediately.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { getAuth } from 'firebase/auth'
import { getMerchantSubscription } from '@hamama/api-client'
import type { MerchantSubscriptionResponse } from '@hamama/shared-types'
import * as Sentry from '@sentry/react-native'

const POLL_INTERVAL_MS = 30_000

export interface SubscriptionGateState {
  isExpired: boolean
  gateReason: MerchantSubscriptionResponse['gateReason']
  trialWarningState: MerchantSubscriptionResponse['trialWarningState']
  daysRemaining: number | null
  loading: boolean
  refresh: () => void
}

export function useSubscriptionGate(): SubscriptionGateState {
  const [state, setState] = useState<Omit<SubscriptionGateState, 'loading' | 'refresh'>>({
    isExpired: false,
    gateReason: null,
    trialWarningState: 'none',
    daysRemaining: null,
  })
  const [loading, setLoading] = useState(true)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const fetchStatus = useCallback(async () => {
    try {
      const auth = getAuth()
      const idToken = await auth.currentUser?.getIdToken()
      if (!idToken) return

      const sub = await getMerchantSubscription(idToken)
      setState({
        isExpired: sub.isExpired,
        gateReason: sub.gateReason,
        trialWarningState: sub.trialWarningState,
        daysRemaining: sub.daysRemaining,
      })
    } catch (err) {
      Sentry.captureException(err)
    } finally {
      setLoading(false)
    }
  }, [])

  const refresh = useCallback(() => {
    setLoading(true)
    void fetchStatus()
  }, [fetchStatus])

  useEffect(() => {
    void fetchStatus()
    intervalRef.current = setInterval(() => void fetchStatus(), POLL_INTERVAL_MS)
    return () => {
      if (intervalRef.current !== null) clearInterval(intervalRef.current)
    }
  }, [fetchStatus])

  return { ...state, loading, refresh }
}
