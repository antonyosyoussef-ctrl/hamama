/**
 * OtpScreen — Story 2.1 & 2.2: OTP Verification (Customer App)
 *
 * Screen 2 of 2 — OTP verification for both registration and login flows.
 * Story 2.1: flow='register' → calls verifyAndRegister endpoint
 * Story 2.2: flow='login'    → calls verifyLogin endpoint (returns role+neighborhoodId from DB)
 *
 * UX-DR22: single-field-per-screen onboarding pattern.
 * AC3 (Story 2.1): Display Arabic lockout message after 5 failed attempts.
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
import { sendOtp, sendLoginOtp, verifyOtp, verifyLogin, type UserRole } from '@hamama/api-client'
import { useLocationOnce } from '../../hooks/use-location'
import { useReferralStore } from '../../stores/referral.store'

// Default neighborhood — seed UUID (backend falls back to this if GPS unavailable)
const DEFAULT_NEIGHBORHOOD_ID = '00000000-0000-4000-8000-000000000001'

const RESEND_COOLDOWN_SECONDS = 60

type OtpFlow = 'register' | 'login'

export default function OtpScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ phone: string; role: UserRole; flow: OtpFlow }>()
  const phone = params.phone ?? ''
  const role = (params.role ?? 'customer') as UserRole
  const flow = (params.flow ?? 'register') as OtpFlow

  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(RESEND_COOLDOWN_SECONDS)
  const [isLocked, setIsLocked] = useState(false)
  const [lockMessage, setLockMessage] = useState('')
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Story 7.3: Read pending referral code captured from deep link
  const pendingReferralCode = useReferralStore((s) => s.pendingCode)
  const clearPendingReferralCode = useReferralStore((s) => s.clearPendingCode)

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
      let customToken: string
      let isNewUser = false

      if (flow === 'login') {
        // Story 2.2: Login flow — role and neighborhoodId restored from DB
        const result = await verifyLogin(phone, otp)
        customToken = result.customToken
      } else {
        // Story 2.1: Registration flow — role and neighborhoodId from request
        // Story 7.3: Pass pending referral code (if any) to the registration endpoint
        const result = await verifyOtp(
          phone,
          otp,
          role,
          DEFAULT_NEIGHBORHOOD_ID,
          pendingReferralCode ?? undefined,
        )
        customToken = result.customToken
        isNewUser = result.isNewUser

        // Story 7.3: Clear the pending referral code after successful registration
        if (isNewUser && pendingReferralCode) {
          clearPendingReferralCode().catch(() => { /* non-fatal */ })
        }
      }

      // Sign into Firebase with the custom token minted by the backend
      await signInWithCustomToken(getAuth(), customToken)

      // Story 2.6 AC1: New users must give explicit consent before accessing home
      // Story 3.1 AC1: GPS permission merged into OTP step — no separate GPS screen
      if (isNewUser && flow === 'register') {
        const location = await useLocationOnce()
        if (location.granted) {
          router.replace(
            `/(consent)/consent?gpsGranted=true&lat=${location.lat}&lng=${location.lng}` as never,
          )
        } else {
          router.replace('/(consent)/consent?gpsGranted=false' as never)
        }
      } else {
        router.replace('/(home)')
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'كود غلط — حاول مرة أخرى'
      // Check if the error indicates lockout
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
      // Use the correct resend endpoint based on flow
      if (flow === 'login') {
        await sendLoginOtp(phone)
      } else {
        await sendOtp(phone, role)
      }
      setOtp('')
      setResendCooldown(RESEND_COOLDOWN_SECONDS)
      // Restart timer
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

  // Lockout Screen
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

        {/* OTP Input */}
        <TextInput
          style={styles.otpInput}
          value={otp}
          onChangeText={(text) => {
            const digits = text.replace(/\D/g, '').slice(0, 6)
            setOtp(digits)
            // Auto-submit when 6 digits entered (short delay lets user see last digit)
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

        {/* Verify Button */}
        <TouchableOpacity
          style={[styles.button, (otp.length !== 6 || loading) && styles.buttonDisabled]}
          onPress={handleVerify}
          disabled={otp.length !== 6 || loading}
          accessibilityRole="button"
          accessibilityLabel="تأكيد الكود"
          accessibilityState={{ disabled: otp.length !== 6 || loading }}
        >
          {loading ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={styles.buttonText}>تأكيد</Text>
          )}
        </TouchableOpacity>

        {/* Resend */}
        <TouchableOpacity
          onPress={handleResend}
          disabled={resendCooldown > 0}
          accessibilityRole="button"
          accessibilityLabel={resendCooldown > 0 ? `إعادة الإرسال بعد ${resendCooldown} ثانية` : 'إعادة إرسال الكود'}
          style={styles.resendContainer}
        >
          <Text style={[styles.resendText, resendCooldown > 0 && styles.resendDisabled]}>
            {resendCooldown > 0
              ? `إعادة الإرسال بعد ${resendCooldown} ثانية`
              : 'إعادة إرسال الكود'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.changePhoneContainer}
          accessibilityRole="button"
          accessibilityLabel="تغيير رقم الموبايل"
        >
          <Text style={styles.changePhoneText}>تغيير رقم الموبايل</Text>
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
    padding: spacing.lg,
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
    lineHeight: 24,
  },
  phoneHighlight: {
    color: colors.primary,
    fontWeight: '600',
  },
  otpInput: {
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    fontSize: 28,
    letterSpacing: 12,
    color: colors.text,
    textAlign: 'center',
    minHeight: 72,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: 12,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    minHeight: 56, // NFR-05.3
    alignItems: 'center',
    justifyContent: 'center',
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
  resendContainer: {
    alignItems: 'center',
    minHeight: 48, // NFR-05.3
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  resendText: {
    fontSize: 15,
    color: colors.primary,
    fontWeight: '500',
  },
  resendDisabled: {
    color: colors.textDisabled,
  },
  changePhoneContainer: {
    alignItems: 'center',
    minHeight: 48, // NFR-05.3
    justifyContent: 'center',
  },
  changePhoneText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  // Lockout screen styles
  lockIcon: {
    fontSize: 64,
    marginBottom: spacing.md,
  },
  lockTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.error,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  lockMessage: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: spacing.xl,
  },
  backButton: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    minHeight: 56,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonText: {
    fontSize: 16,
    color: colors.text,
    fontWeight: '500',
  },
})
