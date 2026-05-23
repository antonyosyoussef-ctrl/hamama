import React, { useEffect, useState } from 'react'
import { Linking } from 'react-native'
import * as Sentry from '@sentry/react-native'
import * as Notifications from 'expo-notifications'
import { Slot, useRootNavigationState, useRouter, useSegments } from 'expo-router'
import PostHog, { PostHogProvider } from 'posthog-react-native'
import { View, I18nManager } from 'react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useTajawalFonts, AccessibilityProvider, ThemeProvider } from '@hamama/ui'
import { getAuth, onAuthStateChanged, signOut } from 'firebase/auth'
import '../lib/firebase' // Initialize Firebase client SDK before any auth calls
import { useReferralStore } from '../stores/referral.store'

// Enforce RTL layout for Arabic (ar-EG) — Story 1.6 AC4
I18nManager.forceRTL(true)

// 30-day session expiry (Story 2.5 AC3)
const SESSION_30_DAYS_MS = 30 * 24 * 60 * 60 * 1000

// TanStack Query client — Story 3.1 (neighborhoods, addresses)
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 5 * 60 * 1000, retry: 1 } },
})

// Initialize Sentry BEFORE any React component renders (AC2)
Sentry.init({
  dsn: process.env['EXPO_PUBLIC_SENTRY_DSN'],
  debug: __DEV__,
  environment: __DEV__ ? 'development' : 'production',
  enableAutoSessionTracking: true,
  sessionTrackingIntervalMillis: 10000,
  // Story 12.3 — Privacy: strip voice transcript from any event payload
  // (Egypt Data Protection Law 151/2020 NFR-02.7)
  beforeSend(event) {
    if (event.request?.data) {
      const data = event.request.data as Record<string, unknown>
      if ('transcript' in data) {
        delete data['transcript']
      }
    }
    return event
  },
})

// Initialize PostHog — EU region for GDPR compliance, Session Replay enabled (AC3)
const posthogKey = process.env['EXPO_PUBLIC_POSTHOG_API_KEY']
if (!posthogKey && !__DEV__) {
  console.warn('[Hamama] EXPO_PUBLIC_POSTHOG_API_KEY is missing — analytics will not be captured')
}
const posthog = new PostHog(posthogKey ?? 'missing', {
  host: 'https://eu.posthog.com',
  enableSessionReplay: true,
})
const posthogAutocapture = { captureScreens: false } as const

export default Sentry.wrap(function RootLayout(): React.JSX.Element | null {
  // Load Tajawal Arabic font — Story 1.6 AC2
  const [fontsLoaded] = useTajawalFonts()

  // Story 2.5 AC1 — Session persistence: check Firebase auth state on app start
  const [authChecked, setAuthChecked] = useState(false)

  const router = useRouter()
  const segments = useSegments()
  const rootNavigationState = useRootNavigationState()

  // Story 7.3: Load pending referral code from AsyncStorage on every app start
  const loadReferralCode = useReferralStore((s) => s.loadFromStorage)
  useEffect(() => {
    loadReferralCode().catch(() => { /* non-fatal */ })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Story 4.5 AC7 — Deep link navigation on FCM push notification tap
  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response: Notifications.NotificationResponse) => {
        const data = response.notification.request.content.data as {
          type?: string
          orderId?: string
        }
        if (data?.type === 'order_status_changed' && data?.orderId) {
          router.push(`/(home)/order/${data.orderId}`)
        }
      },
    )
    return () => subscription.remove()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Story 11.3 — Deep link: hamama-customer://group/:token → group cart screen
  useEffect(() => {
    function handleUrl(event: { url: string }) {
      const match = event.url.match(/hamama-customer:\/\/group\/([0-9a-f-]+)/i)
      if (match?.[1]) {
        router.push(`/(home)/group-cart?token=${match[1]}`)
      }
    }

    const subscription = Linking.addEventListener('url', handleUrl)

    // Handle cold-start deep link
    void Linking.getInitialURL().then((url) => {
      if (url) handleUrl({ url })
    })

    return () => subscription.remove()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!rootNavigationState?.key) return

    const auth = getAuth()
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const inAuthGroup = segments[0] === '(auth)'

      if (user) {
        // Story 2.5 AC3 — Check 30-day session expiry using Firebase lastSignInTime
        const lastSignIn = new Date(user.metadata.lastSignInTime ?? 0).getTime()
        if (Date.now() - lastSignIn > SESSION_30_DAYS_MS) {
          // Session expired — sign out and redirect to login
          await signOut(auth)
          setAuthChecked(true)
          if (!inAuthGroup) {
            router.replace('/(auth)/login')
          }
          return
        }

        // Valid session within 30 days — redirect to Home if currently in auth screens
        setAuthChecked(true)
        if (inAuthGroup) {
          router.replace('/(home)')
        }
      } else {
        // No valid session — redirect to Login if not already in auth screens
        setAuthChecked(true)
        if (!inAuthGroup) {
          router.replace('/(auth)/login')
        }
      }
    })
    return () => unsubscribe()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootNavigationState?.key])

  // Expo Router requires the root layout to mount a navigator on the first render.
  // Auth and font loading still complete in the effects above, but they must not
  // block the Slot from mounting or redirects will fail before navigation is ready.
  void fontsLoaded
  void authChecked

  return (
    <AccessibilityProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <PostHogProvider client={posthog} autocapture={posthogAutocapture}>
            <View style={{ flex: 1 }}>
              <Slot />
            </View>
          </PostHogProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </AccessibilityProvider>
  )
})
