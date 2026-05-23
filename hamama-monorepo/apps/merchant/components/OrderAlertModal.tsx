/**
 * OrderAlertModal — Story 5.3 AC4
 *
 * Full-screen overlay shown when a new order arrives while the merchant
 * app is in the foreground. Displays order summary, countdown timer,
 * and the dominant MerchantAcceptButton.
 *
 * Reuses MerchantAcceptButton behavior from Story 5.2's OrderCard.
 * Dismisses automatically when the acceptance window expires.
 *
 * AC4 requirements:
 * - Full-screen overlay over current screen
 * - MerchantAcceptButton as dominant action
 * - Customer/order summary
 * - Countdown to expiry
 * - Audio + vibration (triggered by caller via expo-av / expo-haptics)
 */
import React, { useState, useEffect, useCallback } from 'react'
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
  ActivityIndicator,
} from 'react-native'
import { lightColors as colors, spacing } from '@hamama/ui'

export interface OrderAlertData {
  orderId: string
  merchantId: string
  itemCount: number
  totalAmount: number
  expiresAt: string  // ISO 8601
}

interface OrderAlertModalProps {
  /** null = modal hidden */
  alert: OrderAlertData | null
  /** Called when merchant taps قبول */
  onAccept: (orderId: string) => Promise<void>
  /** Called when timeout expires OR merchant explicitly dismisses */
  onDismiss: () => void
}

export function OrderAlertModal({ alert, onAccept, onDismiss }: OrderAlertModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [loading, setLoading] = useState(false)
  const [expired, setExpired] = useState(false)
  const { width } = useWindowDimensions()
  const isTablet = width >= 600

  // Reset state when a new alert arrives
  useEffect(() => {
    if (!alert) {
      setExpired(false)
      setLoading(false)
      return
    }

    const expiresMs = new Date(alert.expiresAt).getTime()
    const updateCountdown = () => {
      const remaining = Math.max(0, Math.floor((expiresMs - Date.now()) / 1000))
      setSecondsLeft(remaining)
      if (remaining === 0) {
        setExpired(true)
      }
    }

    updateCountdown()
    const interval = setInterval(updateCountdown, 1000)
    return () => clearInterval(interval)
  }, [alert])

  // Auto-dismiss 3 seconds after expiry
  useEffect(() => {
    if (!expired) return
    const timer = setTimeout(onDismiss, 3000)
    return () => clearTimeout(timer)
  }, [expired, onDismiss])

  const handleAccept = useCallback(async () => {
    if (!alert || expired || loading) return
    setLoading(true)
    try {
      await onAccept(alert.orderId)
      onDismiss()
    } catch {
      // Error handled by caller; modal stays open on failure
    } finally {
      setLoading(false)
    }
  }, [alert, expired, loading, onAccept, onDismiss])

  const formatCountdown = (secs: number): string => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  const buttonMinHeight = isTablet ? 72 : 56

  return (
    <Modal
      visible={!!alert}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>أوردر جديد! 🔔</Text>
        </View>

        {/* Order summary */}
        {alert && (
          <View style={styles.summaryCard}>
            <Text style={styles.itemCount}>
              {alert.itemCount} منتج
            </Text>
            <Text style={styles.totalAmount}>
              LE {alert.totalAmount.toFixed(2)}
            </Text>
          </View>
        )}

        {/* Countdown */}
        <View style={styles.countdownRow}>
          {expired ? (
            <Text style={[styles.countdownText, styles.expiredText]}>
              انتهى وقت القبول - الأوردر راح لتاجر تاني
            </Text>
          ) : (
            <Text style={styles.countdownText}>
              متبقي {formatCountdown(secondsLeft)} للقبول
            </Text>
          )}
        </View>

        {/* Accept button */}
        <TouchableOpacity
          style={[
            styles.acceptButton,
            { minHeight: buttonMinHeight },
            expired && styles.disabledButton,
          ]}
          onPress={handleAccept}
          disabled={expired || loading}
          accessibilityLabel="قبول الأوردر"
          accessibilityRole="button"
        >
          {loading ? (
            <ActivityIndicator color={colors.onPrimary} size="large" />
          ) : (
            <Text style={styles.acceptButtonText}>
              {expired ? 'انتهى الوقت' : 'قبول'}
            </Text>
          )}
        </TouchableOpacity>

        {/* Dismiss link */}
        {!expired && (
          <TouchableOpacity
            style={styles.dismissLink}
            onPress={onDismiss}
            accessibilityLabel="تجاهل الأوردر"
            accessibilityRole="button"
          >
            <Text style={styles.dismissText}>تجاهل</Text>
          </TouchableOpacity>
        )}
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  header: {
    marginBottom: spacing.xl,
    alignItems: 'center',
  },
  headerTitle: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 28,
    color: colors.text,
    textAlign: 'center',
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.lg,
    width: '100%',
    alignItems: 'center',
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  itemCount: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 22,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  totalAmount: {
    fontFamily: 'Tajawal_500Medium',
    fontSize: 18,
    color: colors.textSecondary,
  },
  countdownRow: {
    marginBottom: spacing.xl,
    alignItems: 'center',
  },
  countdownText: {
    fontFamily: 'Tajawal_500Medium',
    fontSize: 16,
    color: colors.textSecondary,
  },
  expiredText: {
    color: colors.error,
    fontFamily: 'Tajawal_700Bold',
    textAlign: 'center',
    fontSize: 15,
  },
  acceptButton: {
    backgroundColor: colors.primary,
    width: '100%',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  disabledButton: {
    backgroundColor: colors.disabled,
  },
  acceptButtonText: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 22,
    color: colors.onPrimary,
  },
  dismissLink: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  dismissText: {
    fontFamily: 'Tajawal_500Medium',
    fontSize: 14,
    color: colors.textSecondary,
  },
})
