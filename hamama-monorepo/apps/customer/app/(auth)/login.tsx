/**
 * LoginScreen — Story 2.2: OTP Login — Returning Users (Customer App)
 *
 * Screen 1 of 2 for returning users — phone number entry.
 * UX-DR22: single-field-per-screen pattern.
 * AC3: Show "الرقم ده مش مسجل" for unregistered phones.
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
import { sendLoginOtp } from '@hamama/api-client'

const EGYPT_PHONE_REGEX = /^01[0125]\d{8}$/

export default function LoginScreen() {
  const router = useRouter()
  const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isValidPhone = EGYPT_PHONE_REGEX.test(phone.trim())

  async function handleSendLoginOtp() {
    const trimmedPhone = phone.trim()
    if (!isValidPhone) {
      setError('أدخل رقم موبايل مصري صحيح (01xxxxxxxxx)')
      return
    }

    setError(null)
    setLoading(true)

    try {
      await sendLoginOtp(trimmedPhone)
      // Navigate to OTP screen with flow='login' so it calls verify-login endpoint
      router.push({
        pathname: '/(auth)/otp',
        params: { phone: trimmedPhone, role: 'customer', flow: 'login' },
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'حصل خطأ — حاول مرة أخرى'
      // AC3: Show inline error for unregistered phones (don't use Alert — better UX)
      if (message.includes('مش مسجل') || message.includes('USER_NOT_FOUND')) {
        setError('الرقم ده مش مسجل — سجّل كمستخدم جديد')
      } else if (message.includes('حظر') || message.includes('OTP_LOCKED')) {
        setError(message)
      } else {
        Alert.alert('خطأ', message)
      }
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
        <Text style={styles.title}>أهلاً بيك تاني</Text>
        <Text style={styles.subtitle}>أدخل رقم موبايلك وهنبعتلك كود للدخول</Text>

        {/* Phone Input */}
        <View style={[styles.inputContainer, error ? styles.inputContainerError : null]}>
          <Text style={styles.prefix}>+20</Text>
          <TextInput
            style={styles.input}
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

        {/* AC3: Register link if user not registered */}
        {error?.includes('مش مسجل') ? (
          <TouchableOpacity
            onPress={() => router.push('/(auth)/register')}
            accessibilityRole="link"
            accessibilityLabel="التسجيل كمستخدم جديد"
          >
            <Text style={styles.registerLink}>سجّل كمستخدم جديد ←</Text>
          </TouchableOpacity>
        ) : null}

        {/* Send OTP Button — min 56dp height (NFR-05.3) */}
        <TouchableOpacity
          style={[styles.button, (!isValidPhone || loading) && styles.buttonDisabled]}
          onPress={handleSendLoginOtp}
          disabled={!isValidPhone || loading}
          accessibilityRole="button"
          accessibilityLabel="إرسال كود الدخول"
          accessibilityState={{ disabled: !isValidPhone || loading }}
        >
          {loading ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={styles.buttonText}>إرسال الكود</Text>
          )}
        </TouchableOpacity>

        {/* Link to registration */}
        <TouchableOpacity
          onPress={() => router.push('/(auth)/register')}
          accessibilityRole="link"
          accessibilityLabel="التسجيل كمستخدم جديد"
          style={styles.switchLink}
        >
          <Text style={styles.switchText}>مستخدم جديد؟ سجّل هنا</Text>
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
  inputContainerError: {
    borderColor: colors.error,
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
    minHeight: 48, // NFR-05.3
  },
  errorText: {
    color: colors.error,
    fontSize: 14,
    marginBottom: spacing.sm,
    textAlign: 'right',
  },
  registerLink: {
    color: colors.primary,
    fontSize: 14,
    textAlign: 'right',
    marginBottom: spacing.md,
    textDecorationLine: 'underline',
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    minHeight: 56, // NFR-05.3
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
  switchLink: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
    minHeight: 48, // NFR-05.3
    justifyContent: 'center',
  },
  switchText: {
    color: colors.primary,
    fontSize: 15,
  },
})

