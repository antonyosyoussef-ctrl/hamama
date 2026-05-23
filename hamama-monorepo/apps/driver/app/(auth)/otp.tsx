/**
 * OtpScreen — Story 2.3: Driver Identity Verification Upload
 *
 * Screen 2 of the driver registration flow — OTP verification.
 * After successful registration (flow='register'): navigate to verify-identity (not home).
 * Supports both register and future login flows.
 *
 * AC3 (lockout): Display Arabic lockout message after 5 failed attempts.
 * NFR-05.1: Arabic (ar-EG) all messages.
 * NFR-05.3: Minimum touch target 48dp.
 */
import React, { useState, useRef, useEffect } from 'react'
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
import { useRouter, useLocalSearchParams } from 'expo-router'
import { getAuth, signInWithCustomToken } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { sendOtp, verifyOtp } from '@hamama/api-client'

const DEFAULT_NEIGHBORHOOD_ID = '00000000-0000-4000-8000-000000000001'
const RESEND_COOLDOWN_SECONDS = 60

export default function OtpScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ phone: string }>()
  const phone = params.phone ?? ''

  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(RESEND_COOLDOWN_SECONDS)
  const [isLocked, setIsLocked] = useState(false)
  const [lockMessage, setLockMessage] = useState('')
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Countdown timer for resend button
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  async function handleVerify() {
    if (otp.length !== 6) return
    setLoading(true)

    try {
      // Driver registration: calls verify-and-register with role=driver
      const result = await verifyOtp(phone, otp, 'driver', DEFAULT_NEIGHBORHOOD_ID)

      // Sign into Firebase with the custom token minted by the backend
      await signInWithCustomToken(getAuth(), result.customToken)

      // Story 2.6 AC1: New drivers must give explicit consent before identity verification
      // Navigate to consent screen (separate route group — bypasses auth redirect)
      router.replace('/(consent)/consent')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'كود غلط — حاول مرة أخرى'
      if (message.includes('حظر') || message.includes('OTP_LOCKED')) {
        setIsLocked(true)
        setLockMessage('تم حظر الدخول لمدة 15 دقيقة — حاول مرة أخرى بعدين')
      } else {
        Alert.alert('خطأ', message)
      }
    } finally {
      setLoading(false)
    }
  }

  async function handleResend() {
    if (resendCooldown > 0) return
    try {
      await sendOtp(phone, 'driver')
      setOtp('')
      setResendCooldown(RESEND_COOLDOWN_SECONDS)
      timerRef.current = setInterval(() => {
        setResendCooldown((prev) => {
          if (prev <= 1) {
            if (timerRef.current) clearInterval(timerRef.current)
            return 0
          }
          return prev - 1
        })
      }, 1000)
      Alert.alert('تم الإرسال', 'تم إرسال كود جديد')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'تعذر إرسال الكود'
      Alert.alert('خطأ', message)
    }
  }

  // Lockout screen
  if (isLocked) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.lockIcon}>🔒</Text>
        <Text style={styles.lockTitle}>تم حظر الدخول</Text>
        <Text style={styles.lockMessage}>{lockMessage}</Text>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="رجوع"
        >
          <Text style={styles.backButtonText}>رجوع</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>
        <Text style={styles.logo}>📱</Text>
        <Text style={styles.title}>أدخل كود التحقق</Text>
        <Text style={styles.subtitle}>
          بعتنا كود من 6 أرقام على{'\n'}
          <Text style={styles.phoneHighlight}>{phone}</Text>
        </Text>

        <TextInput
          style={styles.otpInput}
          value={otp}
          onChangeText={(text) => {
            const digits = text.replace(/\D/g, '').slice(0, 6)
            setOtp(digits)
            if (digits.length === 6 && !loading) {
              setTimeout(handleVerify, 100)
            }
          }}
          placeholder="• • • • • •"
          placeholderTextColor={colors.textDisabled}
          keyboardType="number-pad"
          maxLength={6}
          autoFocus
          textAlign="center"
          accessibilityLabel="كود التحقق المكون من 6 أرقام"
        />

        <TouchableOpacity
          style={[styles.button, (otp.length !== 6 || loading) && styles.buttonDisabled]}
          onPress={handleVerify}
          disabled={otp.length !== 6 || loading}
          accessibilityRole="button"
          accessibilityLabel="تأكيد الكود"
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>تأكيد</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.resendButton, resendCooldown > 0 && styles.resendButtonDisabled]}
          onPress={handleResend}
          disabled={resendCooldown > 0}
          accessibilityRole="button"
          accessibilityLabel="إعادة إرسال الكود"
        >
          <Text style={[styles.resendText, resendCooldown > 0 && styles.resendTextDisabled]}>
            {resendCooldown > 0 ? `إعادة الإرسال بعد ${resendCooldown}s` : 'إعادة إرسال الكود'}
          </Text>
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
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    fontSize: 56,
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 24,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
    lineHeight: 24,
  },
  phoneHighlight: {
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
  },
  otpInput: {
    width: '100%',
    height: 64,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    fontSize: 28,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    backgroundColor: colors.surface,
    textAlign: 'center',
    letterSpacing: 8,
    marginBottom: spacing.lg,
  },
  button: {
    width: '100%',
    height: 56,
    backgroundColor: colors.primary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  resendButton: {
    height: 48,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resendButtonDisabled: {
    opacity: 0.5,
  },
  resendText: {
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    color: colors.primary,
  },
  resendTextDisabled: {
    color: colors.textSecondary,
  },
  // Lockout screen styles
  lockIcon: {
    fontSize: 56,
    marginBottom: spacing.lg,
  },
  lockTitle: {
    fontSize: 22,
    fontFamily: 'Tajawal_700Bold',
    color: colors.error,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  lockMessage: {
    fontSize: 15,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  backButton: {
    height: 56,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.primary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
})
