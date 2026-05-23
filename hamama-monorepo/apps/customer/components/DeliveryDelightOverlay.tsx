/**
 * DeliveryDelightOverlay — Story 7.4
 *
 * Full-screen modal overlay shown once per customer lifetime after their first delivered order.
 * Shows the branded DelightMoment Lottie animation (or a static fallback when reduce-motion
 * is enabled), then reveals the second-order coupon card before dismissing.
 *
 * Accessibility:
 *   - Reduced-motion: replaces animation with a static confetti emoji + message (AC4).
 *   - RTL: all copy is Arabic, writingDirection rtl (AC5).
 *
 * Caller is responsible for only mounting this when
 * orderDetail.firstOrderDelight?.eligible === true.
 */
import React, { useEffect, useState } from 'react'
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  AccessibilityInfo,
} from 'react-native'
import { DelightMoment } from '@hamama/ui'
import { AppTheme } from '@hamama/ui'
import { useAckFirstOrderDelight } from '../hooks/useAckFirstOrderDelight'
import type { FirstOrderDelightInfo } from '@hamama/shared-types'

interface DeliveryDelightOverlayProps {
  /** Customer first name used in the personalized greeting */
  customerName: string
  /** Delight info from OrderDetailResponse.firstOrderDelight */
  delight: FirstOrderDelightInfo
  /** UUID of the first delivered order — needed for the ack call */
  orderId: string
}

type Phase = 'animation' | 'coupon' | 'done'

/**
 * Format a date as a human-readable Arabic expiry string.
 * e.g. "تنتهي في ٣٠ أبريل ٢٠٢٦"
 */
function formatExpiry(isoDate: string | null): string | null {
  if (!isoDate) return null
  return `تنتهي في ${new Date(isoDate).toLocaleDateString('ar-EG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })}`
}

export function DeliveryDelightOverlay({
  customerName,
  delight,
  orderId,
}: DeliveryDelightOverlayProps) {
  const [phase, setPhase] = useState<Phase>('animation')
  const [reduceMotion, setReduceMotion] = useState(false)
  const { mutate: ack } = useAckFirstOrderDelight(orderId)

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => setReduceMotion(enabled))
      .catch(() => { /* ignore — default to animation */ })
  }, [])

  function handleAnimationFinish() {
    setPhase('coupon')
  }

  function handleDismiss() {
    setPhase('done')
    ack()
  }

  if (phase === 'done') return null

  const expiryLabel = formatExpiry(delight.coupon.expiresAt)

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      accessibilityViewIsModal
      onRequestClose={handleDismiss}
    >
      <View style={styles.backdrop}>
        {phase === 'animation' && (
          <>
            {reduceMotion ? (
              /* AC4: static celebratory fallback for reduce-motion */
              <View style={styles.staticContainer}>
                <Text style={styles.staticEmoji} accessibilityRole="image" accessibilityLabel="احتفال">
                  🎊🌟🎊
                </Text>
                <Text style={styles.staticMessage}>
                  {`مبروك يا ${customerName}!`}
                </Text>
                <Text style={styles.staticSubtitle}>
                  أول طلب وصل بنجاح 🎉
                </Text>
                <TouchableOpacity
                  style={styles.continueButton}
                  onPress={handleAnimationFinish}
                  accessibilityRole="button"
                  accessibilityLabel="تابع"
                >
                  <Text style={styles.continueButtonText}>تابع</Text>
                </TouchableOpacity>
              </View>
            ) : (
              /* AC1, AC5: Lottie animation with personalized Arabic message */
              <View style={styles.animationContainer}>
                <DelightMoment
                  name={customerName}
                  onAnimationFinish={handleAnimationFinish}
                  style={styles.delightMoment}
                />
              </View>
            )}
          </>
        )}

        {phase === 'coupon' && (
          /* AC3: coupon reveal after animation */
          <View style={styles.couponContainer}>
            <Text style={styles.couponTitle}>هدية ثاني طلب 🎁</Text>
            <View style={styles.couponCard}>
              <Text style={styles.couponAmount}>
                {delight.coupon.discountEGP} ج.م
              </Text>
              <Text style={styles.couponLabel}>خصم على طلبك الجاي</Text>
              {expiryLabel && (
                <Text style={styles.couponExpiry}>{expiryLabel}</Text>
              )}
            </View>
            <Text style={styles.couponNote}>
              الكوبون هيتطبق تلقائياً عند الدفع في طلبك القادم
            </Text>
            <TouchableOpacity
              style={styles.dismissButton}
              onPress={handleDismiss}
              accessibilityRole="button"
              accessibilityLabel="تمام، شكراً!"
            >
              <Text style={styles.dismissButtonText}>تمام، شكراً! 🙌</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: AppTheme.spacing.xl,
  },

  // ─── Animation phase ────────────────────────────────────────────
  animationContainer: {
    width: '100%',
    alignItems: 'center',
  },
  delightMoment: {
    backgroundColor: AppTheme.colors.background,
    borderRadius: 24,
    padding: AppTheme.spacing.xl,
    width: '100%',
  },

  // ─── Static reduce-motion fallback ──────────────────────────────
  staticContainer: {
    backgroundColor: AppTheme.colors.background,
    borderRadius: 24,
    padding: AppTheme.spacing.xl,
    width: '100%',
    alignItems: 'center',
  },
  staticEmoji: {
    fontSize: 56,
    marginBottom: AppTheme.spacing.md,
  },
  staticMessage: {
    ...AppTheme.typography.heading1,
    color: AppTheme.colors.primary,
    textAlign: 'center',
    writingDirection: 'rtl',
    marginBottom: AppTheme.spacing.sm,
  },
  staticSubtitle: {
    ...AppTheme.typography.body,
    color: AppTheme.colors.text,
    textAlign: 'center',
    writingDirection: 'rtl',
    marginBottom: AppTheme.spacing.xl,
  },
  continueButton: {
    backgroundColor: AppTheme.colors.primary,
    borderRadius: 12,
    paddingVertical: AppTheme.spacing.md,
    paddingHorizontal: AppTheme.spacing.xl,
    minHeight: 48,
    minWidth: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueButtonText: {
    ...AppTheme.typography.body,
    color: '#FFFFFF',
    fontFamily: 'Tajawal-Bold',
  },

  // ─── Coupon phase ────────────────────────────────────────────────
  couponContainer: {
    backgroundColor: AppTheme.colors.background,
    borderRadius: 24,
    padding: AppTheme.spacing.xl,
    width: '100%',
    alignItems: 'center',
  },
  couponTitle: {
    ...AppTheme.typography.heading2,
    color: AppTheme.colors.text,
    textAlign: 'center',
    writingDirection: 'rtl',
    marginBottom: AppTheme.spacing.lg,
  },
  couponCard: {
    backgroundColor: AppTheme.colors.primary,
    borderRadius: 16,
    paddingVertical: AppTheme.spacing.lg,
    paddingHorizontal: AppTheme.spacing.xl,
    alignItems: 'center',
    width: '100%',
    marginBottom: AppTheme.spacing.md,
  },
  couponAmount: {
    fontSize: 48,
    fontFamily: 'Tajawal-Bold',
    color: '#FFFFFF',
    lineHeight: 56,
  },
  couponLabel: {
    ...AppTheme.typography.body,
    color: '#FFFFFF',
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  couponExpiry: {
    fontSize: 12,
    fontFamily: 'Tajawal-Regular',
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
    writingDirection: 'rtl',
    marginTop: AppTheme.spacing.sm,
  },
  couponNote: {
    ...AppTheme.typography.caption,
    color: AppTheme.colors.textSecondary,
    textAlign: 'center',
    writingDirection: 'rtl',
    marginBottom: AppTheme.spacing.xl,
    paddingHorizontal: AppTheme.spacing.md,
  },
  dismissButton: {
    backgroundColor: AppTheme.colors.primary,
    borderRadius: 12,
    paddingVertical: AppTheme.spacing.md,
    paddingHorizontal: AppTheme.spacing.xl,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  dismissButtonText: {
    ...AppTheme.typography.body,
    color: '#FFFFFF',
    fontFamily: 'Tajawal-Bold',
    textAlign: 'center',
  },
})
