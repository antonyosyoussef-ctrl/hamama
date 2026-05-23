/**
 * Pre-launch screen — Story 12.8 AC2 (UX-DR15)
 *
 * Shown when the customer's detected city has launchStatus !== 'live'.
 * Displays city-aware copy and a waitlist phone-number sign-up form.
 * Cart, search, ordering, and payments are unavailable on this screen.
 */
import React, { useState } from 'react'
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { useRouter } from 'expo-router'
import { useMutation } from '@tanstack/react-query'
import { registerCityWaitlist } from '@hamama/api-client'
import { lightColors as colors, spacing } from '@hamama/ui'
import { useLocationStore } from '../../stores/location.store'

export default function PreLaunchScreen() {
  const router = useRouter()
  const cityNameAr = useLocationStore((s) => s.cityNameAr)
  const cityId = useLocationStore((s) => s.cityId)

  const [phone, setPhone] = useState('')
  const [joined, setJoined] = useState(false)

  const { mutate: joinWaitlist, isPending } = useMutation({
    mutationFn: () =>
      registerCityWaitlist({
        cityId: cityId ?? '',
        phone: phone.trim() || undefined,
      }),
    onSuccess: () => {
      setJoined(true)
    },
    onError: () => {
      Alert.alert('خطأ', 'حصل خطأ أثناء التسجيل، حاول تاني')
    },
  })

  const cityLabel = cityNameAr ?? 'مدينتك'

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.inner} accessibilityRole="main">
        {/* Illustration */}
        <Text
          style={styles.icon}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          🌱
        </Text>

        {/* Heading */}
        <Text style={styles.heading} accessibilityRole="header">
          {`لسه محمامة في ${cityLabel}`}
        </Text>

        <Text style={styles.subheading}>
          بنشتغل قد ما يتفتح إيه بيحصل، اتسجل في قائمة الانتظار وهنبعتلك إشعار أول ما حمامة توصل.
        </Text>

        {joined ? (
          <View
            style={styles.successBox}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
          >
            <Text style={styles.successText}>✅ اتسجلت! هنبعتلك إشعار قريب.</Text>
          </View>
        ) : (
          <>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="رقم تليفونك (اختياري)"
              keyboardType="phone-pad"
              textAlign="right"
              accessibilityLabel="رقم التليفون"
              maxLength={15}
            />

            <TouchableOpacity
              style={[styles.button, isPending && styles.buttonDisabled]}
              onPress={() => joinWaitlist()}
              disabled={isPending}
              accessibilityLabel="سجلك في الانتظار"
              accessibilityRole="button"
            >
              {isPending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>سجلك في الانتظار</Text>
              )}
            </TouchableOpacity>
          </>
        )}

        {/* Allow returning to location picker */}
        <TouchableOpacity
          style={styles.changeLocationButton}
          onPress={() => router.replace('/(home)/gps-picker')}
          accessibilityLabel="غير موقعك"
          accessibilityRole="button"
        >
          <Text style={styles.changeLocationText}>غير موقعك</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  inner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  icon: {
    fontSize: 64,
    marginBottom: spacing.lg,
  },
  heading: {
    fontSize: 22,
    fontFamily: 'Tajawal_700Bold',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subheading: {
    fontSize: 15,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: spacing.xl,
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.md,
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    marginBottom: spacing.md,
  },
  button: {
    width: '100%',
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  successBox: {
    backgroundColor: '#e8f5e9',
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  successText: {
    fontSize: 15,
    fontFamily: 'Tajawal_400Regular',
    color: '#2e7d32',
    textAlign: 'center',
  },
  changeLocationButton: {
    marginTop: spacing.xl,
  },
  changeLocationText: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.primary,
    textDecorationLine: 'underline',
  },
})
