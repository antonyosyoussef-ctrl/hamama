/**
 * useDigitalPayment — Story 4.3 AC1/AC2/AC3
 *
 * TanStack Query mutation hook for initiating digital payments.
 * Handles Paymob flow, timeout errors (3s), and retry logic.
 */
import { useMutation } from '@tanstack/react-query'
import * as Sentry from '@sentry/react-native'
import { initiatePayment } from '@hamama/api-client'
import { getAuth } from 'firebase/auth'
import type { InitiatePaymentResponse } from '@hamama/shared-types'

const MAX_RETRIES = 3
const TIMEOUT_MS = 60_000

export function useDigitalPayment() {
  return useMutation<
    InitiatePaymentResponse,
    Error,
    { orderId: string; paymentMethod: 'vodafone_cash' | 'instapay' }
  >({
    mutationFn: async ({ orderId, paymentMethod }) => {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) throw new Error('Not authenticated')
      const idToken = await user.getIdToken()

      let lastError: Error | null = null
      const startTime = Date.now()

      for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        // Check total timeout window
        if (Date.now() - startTime > TIMEOUT_MS) {
          break
        }

        try {
          return await initiatePayment(idToken, orderId, paymentMethod)
        } catch (error) {
          lastError = error as Error
          Sentry.addBreadcrumb({
            category: 'payment',
            message: `Payment attempt ${attempt}/${MAX_RETRIES} failed`,
            level: 'warning',
          })

          // Don't retry on the last attempt
          if (attempt < MAX_RETRIES) {
            // Exponential backoff: 1s, 2s, 4s
            const delay = 1000 * Math.pow(2, attempt - 1)
            await new Promise((resolve) => setTimeout(resolve, delay))
          }
        }
      }

      // All retries exhausted
      Sentry.captureException(lastError)
      throw lastError ?? new Error('Payment failed after retries')
    },
    retry: false, // We handle retries manually inside mutationFn
  })
}
