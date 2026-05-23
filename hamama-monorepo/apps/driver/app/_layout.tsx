import React, { useEffect, useState } from 'react'
import * as Sentry from '@sentry/react-native'
import { Slot, useRouter, useSegments } from 'expo-router'
import PostHog, { PostHogProvider } from 'posthog-react-native'
import { StatusBar } from 'expo-status-bar'
import { View, I18nManager } from 'react-native'
import { useTajawalFonts, AccessibilityProvider, ThemeProvider } from '@hamama/ui'
import { getAuth, onAuthStateChanged, signOut } from 'firebase/auth'
import '../lib/firebase' // Initialize Firebase client SDK before any auth calls

// Enforce RTL layout for Arabic (ar-EG) — Story 1.6 AC4
I18nManager.forceRTL(true)

// 30-day session expiry (Story 2.5 AC3)
const SESSION_30_DAYS_MS = 30 * 24 * 60 * 60 * 1000

// Initialize Sentry BEFORE any React component renders (AC2)
Sentry.init({
  dsn: process.env['EXPO_PUBLIC_SENTRY_DSN'],
  debug: __DEV__,
  environment: __DEV__ ? 'development' : 'production',
  enableAutoSessionTracking: true,
  sessionTrackingIntervalMillis: 10000,
})

// Initialize PostHog — EU region, no Session Replay for driver app (performance) (AC3)
const posthogKey = process.env['EXPO_PUBLIC_POSTHOG_API_KEY']
if (!posthogKey && !__DEV__) {
  console.warn('[Hamama] EXPO_PUBLIC_POSTHOG_API_KEY is missing — analytics will not be captured')
}
const posthog = new PostHog(posthogKey ?? 'missing', {
  host: 'https://eu.posthog.com',
  enableSessionReplay: false,
})

export default Sentry.wrap(function RootLayout(): React.JSX.Element | null {
  // Load Tajawal Arabic font — Story 1.6 AC2
  const [fontsLoaded] = useTajawalFonts()

  // Story 2.3 AC2 — Session persistence: check Firebase auth state on app start
  const [authChecked, setAuthChecked] = useState(false)
  const router = useRouter()
  const segments = useSegments()

  useEffect(() => {
    if (!fontsLoaded) return undefined

    const auth = getAuth()
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const inAuthGroup = segments[0] === '(auth)'

      if (user) {
        // Story 2.5 AC3 — Check 30-day session expiry using Firebase lastSignInTime
        const lastSignIn = new Date(user.metadata.lastSignInTime ?? 0).getTime()
        if (Date.now() - lastSignIn > SESSION_30_DAYS_MS) {
          // Session expired — sign out and redirect to register
          await signOut(auth)
          setAuthChecked(true)
          if (!inAuthGroup) {
            router.replace('/(auth)/register')
          }
          return
        }

        // Valid session within 30 days — redirect to Home if currently in auth screens
        if (inAuthGroup) {
          router.replace('/(home)')
        }
      } else {
        // No valid session — redirect to Register if not already in auth screens
        if (!inAuthGroup) {
          router.replace('/(auth)/register')
        }
      }
      setAuthChecked(true)
    })
    return () => unsubscribe()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontsLoaded])

  // Root Layout must mount a Slot before auth redirects can run.
  if (!fontsLoaded) {
    return null
  }

  void authChecked

  return (
    <AccessibilityProvider>
      <ThemeProvider>
        <PostHogProvider client={posthog}>
          <View style={{ flex: 1 }}>
            <StatusBar style="auto" />
            <Slot />
          </View>
        </PostHogProvider>
      </ThemeProvider>
    </AccessibilityProvider>
  )
})
