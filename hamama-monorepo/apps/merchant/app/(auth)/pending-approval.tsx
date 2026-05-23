/**
 * PendingApprovalScreen — Story 2.4: Merchant Activation via Admin Approval
 *
 * AC1: Shown after merchant OTP registration is complete.
 * Merchant sees: "تم تسجيل المحل — بننتظر موافقة الإدارة"
 * This screen is displayed when is_active = false (not yet approved by admin).
 *
 * The screen polls for approval every 30 seconds.
 * When approved, the merchant is redirected to the home screen.
 */
import React, { useEffect, useRef } from 'react'
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from 'react-native'
import { useRouter } from 'expo-router'
import { AppTheme } from '@hamama/ui'

// Poll interval: 30 seconds — check if merchant has been approved
const POLL_INTERVAL_MS = 30_000

interface Props {
  /** Undocumented prop — allows parent to pass customToken for session refresh polling */
  customToken?: string
}

export default function PendingApprovalScreen({ customToken: _customToken }: Props) {
  const router = useRouter()
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Start polling for approval
  useEffect(() => {
    // Immediate check on mount
    void checkApprovalStatus()

    // Poll every 30 seconds
    intervalRef.current = setInterval(() => {
      void checkApprovalStatus()
    }, POLL_INTERVAL_MS)

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /**
   * Polls the backend for merchant activation status.
   * If approved (is_active = true), redirects to merchant home.
   * Called on mount and every 30 seconds.
   */
  async function checkApprovalStatus(): Promise<void> {
    try {
      const apiUrl = process.env['EXPO_PUBLIC_API_URL'] ?? 'http://localhost:3001'
      const res = await fetch(`${apiUrl}/api/v1/merchant/me/status`, {
        // No auth header needed — endpoint returns current activation status
        // This is a lightweight public-ish endpoint (requires Bearer token)
        headers: {},
      })

      if (!res.ok) return // Network error or token issue — keep showing waiting screen

      const json = await res.json() as { data: { isActive: boolean } }
      if (json.data.isActive) {
        // Merchant approved! Clear interval and navigate to home
        if (intervalRef.current) clearInterval(intervalRef.current)
        router.replace('/(home)' as Parameters<typeof router.replace>[0])
      }
      // If not yet approved, keep showing waiting screen (no state change needed)
    } catch {
      // Silently ignore network errors — continue polling
    }
  }

  function handleContactSupport(): void {
    Alert.alert(
      'تواصل مع الدعم',
      'لو محتاج مساعدة، تواصل معنا عبر الواتساب أو اتصل بنا.\n\n📞 01000000000',
      [{ text: 'تمام', style: 'default' }],
    )
  }

  return (
    <View style={styles.container}>
      {/* Status Icon */}
      <View style={styles.iconContainer}>
        <Text style={styles.icon}>🕐</Text>
      </View>

      {/* Main Message — AC1 */}
      <Text style={styles.title}>تم تسجيل المحل</Text>
      <Text style={styles.subtitle}>بننتظر موافقة الإدارة</Text>

      {/* Explanatory Text */}
      <Text style={styles.description}>
        فريق حمامة بيراجع بيانات محلك دلوقتي.{'\n'}
        هتوصلك إشعار على طول لما يتفعّل.
      </Text>

      {/* Polling Indicator */}
      <View style={styles.pollingRow}>
        <ActivityIndicator size="small" color={AppTheme.colors.primary} />
        <Text style={styles.pollingText}>بنتحقق من الحالة كل 30 ثانية...</Text>
      </View>

      {/* Divider */}
      <View style={styles.divider} />

      {/* Support Button */}
      <TouchableOpacity onPress={handleContactSupport} style={styles.supportButton}>
        <Text style={styles.supportButtonText}>تواصل مع الدعم</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: AppTheme.spacing.xl,
    paddingVertical: AppTheme.spacing.xxl,
  },
  iconContainer: {
    marginBottom: AppTheme.spacing.lg,
  },
  icon: {
    fontSize: 64,
    textAlign: 'center',
  },
  title: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 24,
    color: AppTheme.colors.text,
    textAlign: 'center',
    marginBottom: AppTheme.spacing.xs,
  },
  subtitle: {
    fontFamily: 'Tajawal_500Medium',
    fontSize: 18,
    color: AppTheme.colors.primary,
    textAlign: 'center',
    marginBottom: AppTheme.spacing.md,
  },
  description: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: AppTheme.spacing.lg,
  },
  pollingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: AppTheme.spacing.sm,
    marginBottom: AppTheme.spacing.xl,
  },
  pollingText: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 13,
    color: '#999',
  },
  divider: {
    width: '60%',
    height: 1,
    backgroundColor: '#E0E0E0',
    marginBottom: AppTheme.spacing.xl,
  },
  supportButton: {
    paddingVertical: AppTheme.spacing.sm,
    paddingHorizontal: AppTheme.spacing.lg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: AppTheme.colors.primary,
  },
  supportButtonText: {
    fontFamily: 'Tajawal_500Medium',
    fontSize: 14,
    color: AppTheme.colors.primary,
  },
})
