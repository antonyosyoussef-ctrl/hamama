/**
 * RegisterScreen — Story 2.3: Driver Identity Verification Upload
 *
 * Screen 1 of the driver registration flow — phone number entry.
 * Follows single-field-per-screen UX pattern (UX-DR22).
 * Reuses backend POST /api/v1/auth/otp/send endpoint (role=driver).
 *
 * NFR-05.1: Arabic (ar-EG) as primary language.
 * NFR-05.3: Minimum touch target 48dp.
 * NFR-05.4: RTL layout (enforced in root layout).
 */
import React, { useState } from 'react'
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'
import { sendOtp } from '@hamama/api-client'

const EGYPT_PHONE_REGEX = /^01[0125]\d{8}$/

export default function RegisterScreen() {
  const router = useRouter()
  const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isValidPhone = EGYPT_PHONE_REGEX.test(phone.trim())

  async function handleSendOtp() {
    const trimmedPhone = phone.trim()
    if (!isValidPhone) {
      setError('أدخل رقم موبايل مصري صحيح (01xxxxxxxxx)')
      return
    }

    setError(null)
    setLoading(true)

    try {
      await sendOtp(trimmedPhone, 'driver')
      router.push({
        pathname: '/(auth)/otp',
        params: { phone: trimmedPhone, flow: 'register' },
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'خطأ غير متوقع — حاول مرة أخرى'
      Alert.alert('خطأ', msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.inner}>
        <Text style={styles.title}>حمامة — سائق</Text>
        <Text style={styles.subtitle}>ادخل رقم موبايلك عشان نبدأ</Text>

        <TextInput
          style={[styles.input, error && styles.inputError]}
          value={phone}
          onChangeText={(text) => {
            setPhone(text)
            if (error) setError(null)
          }}
          placeholder="01xxxxxxxxx"
          placeholderTextColor={colors.textSecondary}
          keyboardType="phone-pad"
          maxLength={11}
          textAlign="right"
          returnKeyType="done"
          onSubmitEditing={handleSendOtp}
          accessibilityLabel="رقم الموبايل"
        />

        {error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity
          style={[styles.button, (!isValidPhone || loading) && styles.buttonDisabled]}
          onPress={handleSendOtp}
          disabled={!isValidPhone || loading}
          accessibilityLabel="إرسال كود التحقق"
          accessibilityRole="button"
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>ابعتلي الكود</Text>
          )}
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
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  input: {
    height: 56,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    fontSize: 18,
    fontFamily: 'Tajawal_500Medium',
    color: colors.text,
    backgroundColor: colors.surface,
    marginBottom: spacing.md,
  },
  inputError: {
    borderColor: colors.error,
  },
  errorText: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.error,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  button: {
    height: 56,
    backgroundColor: colors.primary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
})
