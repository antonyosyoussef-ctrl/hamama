import React, { useEffect, useState, useRef, useCallback } from 'react'
import * as Sentry from '@sentry/react-native'
import { Slot, useRouter, useSegments } from 'expo-router'
import PostHog, { PostHogProvider } from 'posthog-react-native'
import { StatusBar } from 'expo-status-bar'
import { View, I18nManager, Platform } from 'react-native'
import { useTajawalFonts, AccessibilityProvider, ThemeProvider } from '@hamama/ui'
import { getAuth, onAuthStateChanged, signOut } from 'firebase/auth'
import * as Notifications from 'expo-notifications'
import { getMerchantStatus } from '../lib/orders-api'
import '../lib/firebase' // Initialize Firebase client SDK before any auth calls
import {
  setupMerchantOrderChannel,
  registerMerchantOrderCategory,
  parseForegroundMerchantOrder,
  parseNotificationAction,
  parseWeeklyTopSellerDeepLink,
  hapticAcceptConfirmation,
} from '../lib/notification-payload-handler'
import { OrderAlertModal } from '../components/OrderAlertModal'
import type { OrderAlertData } from '../components/OrderAlertModal'
import { acceptOrder } from '../lib/orders-api'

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

// Initialize PostHog — EU region, no Session Replay for merchant app (performance) (AC3)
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

  // Story 2.5 AC1 — Session persistence: check Firebase auth state on app start
  const [authChecked, setAuthChecked] = useState(false)
  const router = useRouter()
  const segments = useSegments()

  // Story 5.3 — Foreground order alert state
  const [orderAlert, setOrderAlert] = useState<OrderAlertData | null>(null)
  const foregroundSubRef = useRef<Notifications.Subscription | null>(null)
  const responseSubRef = useRef<Notifications.Subscription | null>(null)

  // Handle background/notification-tap accept action — Story 5.3 AC3
  // Also handles weekly top-seller deep link — Story 8.3 AC4
  const handleNotificationResponse = useCallback(async (response: Notifications.NotificationResponse) => {
    // Story 8.3: weekly top-seller notification → navigate to earnings weekly tab
    const weeklyDeepLink = parseWeeklyTopSellerDeepLink(response)
    if (weeklyDeepLink) {
      router.push('/(home)/earnings?tab=week' as Parameters<typeof router.push>[0])
      return
    }

    const action = parseNotificationAction(response)
    if (!action || action.type !== 'accept_order') return
    try {
      await acceptOrder(action.orderId)
      await hapticAcceptConfirmation()
    } catch {
      // Background action failure is silently logged; merchant can accept via app
    }
  }, [router])

  // Set up notification channel + category + listeners — Story 5.3 AC1, AC2, AC3
  useEffect(() => {
    if (Platform.OS === 'web') return undefined

    void setupMerchantOrderChannel()
    void registerMerchantOrderCategory()

    // Foreground handler: show OrderAlertModal instead of default notification
    Notifications.setNotificationHandler({
      handleNotification: async (notification) => {
        const isMerchantOrder = !!parseForegroundMerchantOrder(notification)
        return {
          shouldShowAlert: !isMerchantOrder,  // suppress system alert — modal handles it
          shouldPlaySound: !isMerchantOrder,
          shouldSetBadge: true,
        }
      },
    })

    foregroundSubRef.current = Notifications.addNotificationReceivedListener((notification) => {
      const payload = parseForegroundMerchantOrder(notification)
      if (!payload) return
      setOrderAlert({
        orderId: payload.orderId,
        merchantId: payload.merchantId,
        itemCount: parseInt(payload.itemCount, 10),
        totalAmount: parseFloat(payload.totalAmount),
        expiresAt: payload.expiresAt,
      })
    })

    responseSubRef.current = Notifications.addNotificationResponseReceivedListener(
      (response) => { void handleNotificationResponse(response) },
    )

    return () => {
      foregroundSubRef.current?.remove()
      responseSubRef.current?.remove()
    }
  }, [handleNotificationResponse])

  useEffect(() => {
    if (!fontsLoaded) return undefined

    const auth = getAuth()
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const inAuthGroup = segments[0] === '(auth)'
      const inConsentGroup = segments[0] === '(consent)'

      if (user) {
        // AC3 — Check 30-day session expiry using Firebase lastSignInTime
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

        // Valid session — check consent + activation status before routing
        try {
          const status = await getMerchantStatus()

          setAuthChecked(true)

          if (!status.consentGiven) {
            // Merchant has not given PDPL consent yet — show consent screen first
            if (!inConsentGroup) {
              router.replace('/(consent)/consent' as Parameters<typeof router.replace>[0])
            }
          } else if (!status.isActive) {
            // Consent given but pending admin approval
            if (!inConsentGroup && segments[1] !== 'pending-approval') {
              router.replace('/(auth)/pending-approval' as Parameters<typeof router.replace>[0])
            }
          } else {
            // Consent given + active — go to home
            if (inAuthGroup || inConsentGroup) {
              router.replace('/(home)' as Parameters<typeof router.replace>[0])
            }
          }
        } catch {
          // Could not fetch status (e.g. no network) — fall back to home routing
          setAuthChecked(true)
          if (inAuthGroup || inConsentGroup) {
            router.replace('/(home)' as Parameters<typeof router.replace>[0])
          }
        }
      } else {
        // No valid session — redirect to login
        setAuthChecked(true)
        if (!inAuthGroup) {
          router.replace('/(auth)/login')
        }
      }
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
            {/* Story 5.3 AC4 — Foreground full-screen order alert */}
            <OrderAlertModal
              alert={orderAlert}
              onAccept={async (orderId) => {
                await acceptOrder(orderId)
                await hapticAcceptConfirmation()
              }}
              onDismiss={() => setOrderAlert(null)}
            />
          </View>
        </PostHogProvider>
      </ThemeProvider>
    </AccessibilityProvider>
  )
})
