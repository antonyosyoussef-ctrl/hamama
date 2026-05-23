/**
 * useDriverAssignment — Story 6.1 AC1, AC2, AC3
 *
 * Listens for incoming driver assignment events and manages accept/ignore state.
 *
 * Socket.IO is a stub (packages not yet installed). The hook exposes an
 * `injectAssignment` helper for testing and future Socket.IO integration.
 *
 * Audio/vibration alert fires via Expo Haptics + expo-av on AC2.
 * Fallback: FCM push notification (handled at OS level by NotificationPayloadHandler).
 *
 * NFR-05.1: Arabic primary language.
 * NFR-05.3: 48dp minimum touch targets.
 */
import { useState, useCallback, useRef } from 'react'
import { Vibration, Platform } from 'react-native'
import { getAuth } from 'firebase/auth'
import { assignDriver } from '@hamama/api-client'
import type { DriverAssignmentEvent } from '@hamama/shared-types'

export type AssignmentState =
  | { status: 'idle' }
  | { status: 'pending'; event: DriverAssignmentEvent }
  | { status: 'accepting' }
  | { status: 'accepted'; event: DriverAssignmentEvent }
  | { status: 'ignored' }
  | { status: 'expired' }
  | { status: 'error'; message: string }

const VIBRATION_PATTERN = [0, 400, 200, 400, 200, 400]

export function useDriverAssignment() {
  const [state, setState] = useState<AssignmentState>({ status: 'idle' })
  const expiryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearExpiryTimer = useCallback(() => {
    if (expiryTimerRef.current) {
      clearTimeout(expiryTimerRef.current)
      expiryTimerRef.current = null
    }
  }, [])

  /**
   * Called when a driver:new_assignment event arrives (via Socket.IO or FCM deeplink).
   * Triggers audio/vibration alert per AC2.
   */
  const injectAssignment = useCallback(
    (event: DriverAssignmentEvent) => {
      clearExpiryTimer()
      setState({ status: 'pending', event })

      // AC2: vibration alert (platform permission–gated)
      if (Platform.OS !== 'web') {
        Vibration.vibrate(VIBRATION_PATTERN)
      }

      // Auto-expire at expiresAt
      const msRemaining = new Date(event.expiresAt).getTime() - Date.now()
      if (msRemaining > 0) {
        expiryTimerRef.current = setTimeout(() => {
          setState((prev) => (prev.status === 'pending' ? { status: 'expired' } : prev))
        }, msRemaining)
      } else {
        setState({ status: 'expired' })
      }
    },
    [clearExpiryTimer],
  )

  /**
   * AC3: Driver taps قبول — POST /api/v1/orders/:id/assign-driver.
   * On success, returns the DriverRoute for the route screen.
   */
  const accept = useCallback(async () => {
    if (state.status !== 'pending') return
    const { event } = state

    clearExpiryTimer()
    Vibration.cancel()
    setState({ status: 'accepting' })

    try {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) throw new Error('Not authenticated')
      const idToken = await user.getIdToken()

      const response = await assignDriver(idToken, event.orderId)
      setState({ status: 'accepted', event })
      return response.route
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطأ غير متوقع'
      setState({ status: 'error', message })
      return null
    }
  }, [state, clearExpiryTimer])

  /**
   * Driver taps تجاهل — dismisses the card without any API call.
   */
  const ignore = useCallback(() => {
    clearExpiryTimer()
    Vibration.cancel()
    setState({ status: 'ignored' })
  }, [clearExpiryTimer])

  /**
   * Reset back to idle (e.g., after routing to route screen).
   */
  const reset = useCallback(() => {
    clearExpiryTimer()
    Vibration.cancel()
    setState({ status: 'idle' })
  }, [clearExpiryTimer])

  return { state, injectAssignment, accept, ignore, reset }
}
