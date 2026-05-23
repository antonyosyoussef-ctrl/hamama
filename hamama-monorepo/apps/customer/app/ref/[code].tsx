/**
 * Referral Deep Link Screen — Story 7.3 AC2
 *
 * Route: hamama-customer://ref/:code
 * File: app/ref/[code].tsx
 *
 * Captures the referral code from the deep link URL, persists it
 * to AsyncStorage via the referral store, then redirects to the
 * registration screen.
 *
 * This screen renders for < 1 second — just a spinner while it saves the code.
 */
import React, { useEffect } from 'react'
import { View, ActivityIndicator, StyleSheet } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { lightColors as colors } from '@hamama/ui'
import { useReferralStore } from '../../stores/referral.store'

const REFERRAL_CODE_REGEX = /^[A-Z0-9]{6,10}$/

export default function ReferralDeepLinkScreen() {
  const { code } = useLocalSearchParams<{ code: string }>()
  const router = useRouter()
  const setPendingCode = useReferralStore((s) => s.setPendingCode)

  useEffect(() => {
    async function capture() {
      const upperCode = (code ?? '').toUpperCase()
      if (REFERRAL_CODE_REGEX.test(upperCode)) {
        await setPendingCode(upperCode)
      }
      // Always redirect to register — whether code is valid or not
      router.replace('/(auth)/register')
    }

    capture().catch(() => router.replace('/(auth)/register'))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={colors.terracottaGold} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
})
