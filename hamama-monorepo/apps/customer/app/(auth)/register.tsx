/**
 * RegisterScreen — Story 2.1: OTP Phone Registration (Customer App)
 *
 * Screen 1 of 2 — Phone number entry.
 * UX-DR22: single-field-per-screen onboarding pattern.
 * NFR-05.1: Arabic (ar-EG) as primary language.
 * NFR-05.3: Minimum touch target 48dp.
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
      await sendOtp(trimmedPhone, 'customer')
      // Navigate to OTP screen, passing the phone number
      router.push({
        pathname: '/(auth)/otp',
        params: { phone: trimmedPhone, role: 'customer' },
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'حصل خطأ — حاول مرة أخرى'
      Alert.alert('خطأ', message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>
        {/* Logo / Brand */}
        <Text style={styles.logo}>حمامة 🕊️</Text>
        <Text style={styles.title}>سجّل دلوقتي</Text>
        <Text style={styles.subtitle}>أدخل رقم موبايلك وهنبعتلك كود تحقق</Text>

        {/* Phone Input */}
        <View style={styles.inputContainer}>
          <Text style={styles.prefix}>+20</Text>
          <TextInput
            style={[styles.input, error ? styles.inputError : null]}
            value={phone}
            onChangeText={(text) => {
              setPhone(text)
              if (error) setError(null)
            }}
            placeholder="01xxxxxxxxx"
            placeholderTextColor={colors.textDisabled}
            keyboardType="phone-pad"
            maxLength={11}
            autoFocus
            textAlign="left"
            accessibilityLabel="رقم الموبايل المصري"
          />
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {/* Send OTP Button — min 48dp height (NFR-05.3) */}
        <TouchableOpacity
          style={[styles.button, (!isValidPhone || loading) && styles.buttonDisabled]}
          onPress={handleSendOtp}
          disabled={!isValidPhone || loading}
          accessibilityRole="button"
          accessibilityLabel="إرسال كود التحقق"
          accessibilityState={{ disabled: !isValidPhone || loading }}
        >
          {loading ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={styles.buttonText}>إرسال الكود</Text>
          )}
        </TouchableOpacity>

        <Text style={styles.hint}>
          بالتسجيل، أنت توافق على سياسة الخصوصية وشروط الاستخدام
        </Text>
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    alignItems: 'stretch',
  },
  logo: {
    fontSize: 48,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
    minHeight: 56,
    paddingHorizontal: spacing.md,
  },
  prefix: {
    fontSize: 16,
    color: colors.textSecondary,
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: 18,
    color: colors.text,
    minHeight: 48,  // NFR-05.3
  },
  inputError: {
    borderColor: colors.error,
  },
  errorText: {
    color: colors.error,
    fontSize: 14,
    marginBottom: spacing.sm,
    textAlign: 'right',
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    minHeight: 56,  // NFR-05.3 (48dp minimum; 56dp for comfort)
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: colors.onPrimary,
    fontSize: 18,
    fontWeight: '600',
  },
  hint: {
    fontSize: 12,
    color: colors.textDisabled,
    textAlign: 'center',
  },
})
