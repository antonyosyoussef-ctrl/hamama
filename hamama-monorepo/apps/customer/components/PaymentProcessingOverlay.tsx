/**
 * PaymentProcessingOverlay — Story 4.3 AC2/AC3
 *
 * Full-screen overlay shown during digital payment processing.
 * Shows spinner, Arabic status text, retry progress, and cancel button.
 */
import React from 'react'
import {
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  Modal,
} from 'react-native'
import { lightColors as colors, spacing } from '@hamama/ui'

interface PaymentProcessingOverlayProps {
  visible: boolean
  status: 'processing' | 'retrying' | 'failed' | 'timeout'
  retryAttempt?: number
  maxRetries?: number
  onCancel: () => void
  onRetryPaymentMethod: () => void
}

export function PaymentProcessingOverlay({
  visible,
  status,
  retryAttempt = 0,
  maxRetries = 3,
  onCancel,
  onRetryPaymentMethod,
}: PaymentProcessingOverlayProps) {
  const getStatusText = () => {
    switch (status) {
      case 'processing':
        return 'جاري معالجة الدفع...'
      case 'retrying':
        return `محاولة ${retryAttempt} من ${maxRetries}`
      case 'timeout':
        return 'فيه مشكلة في الدفع — حاول مرة تانية'
      case 'failed':
        return 'فشل الدفع — اختار طريقة دفع تانية'
      default:
        return 'جاري المعالجة...'
    }
  }

  const showSpinner = status === 'processing' || status === 'retrying'
  const showRetryButton = status === 'timeout'
  const showChangePaymentButton = status === 'failed'

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          {showSpinner && (
            <ActivityIndicator
              size="large"
              color={colors.terracottaGold}
              style={styles.spinner}
            />
          )}

          {status === 'failed' && (
            <Text style={styles.errorIcon}>❌</Text>
          )}

          {status === 'timeout' && (
            <Text style={styles.errorIcon}>⏳</Text>
          )}

          <Text style={styles.statusText}>{getStatusText()}</Text>

          {showRetryButton && (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={onCancel}
              accessibilityRole="button"
              accessibilityLabel="حاول مرة تانية"
            >
              <Text style={styles.primaryButtonText}>حاول مرة تانية</Text>
            </TouchableOpacity>
          )}

          {showChangePaymentButton && (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={onRetryPaymentMethod}
              accessibilityRole="button"
              accessibilityLabel="اختار طريقة دفع تانية"
            >
              <Text style={styles.primaryButtonText}>اختار طريقة دفع تانية</Text>
            </TouchableOpacity>
          )}

          {(status === 'processing' || status === 'retrying') && (
            <TouchableOpacity
              style={styles.cancelLink}
              onPress={onCancel}
              accessibilityRole="button"
              accessibilityLabel="إلغاء"
            >
              <Text style={styles.cancelLinkText}>إلغاء</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: spacing.xl,
    alignItems: 'center',
    width: '100%',
    maxWidth: 320,
  },
  spinner: {
    marginBottom: spacing.md,
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: spacing.md,
  },
  statusText: {
    fontFamily: 'Tajawal-Medium',
    fontSize: 16,
    color: '#1A1A2E',
    textAlign: 'center',
    marginBottom: spacing.lg,
    writingDirection: 'rtl',
  },
  primaryButton: {
    backgroundColor: colors.terracottaGold,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  primaryButtonText: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 16,
    color: '#FFFFFF',
  },
  cancelLink: {
    marginTop: spacing.sm,
    padding: spacing.sm,
  },
  cancelLinkText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 14,
    color: '#999',
    textDecorationLine: 'underline',
  },
})
