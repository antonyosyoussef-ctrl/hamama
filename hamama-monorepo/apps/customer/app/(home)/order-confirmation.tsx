/**
 * Order Confirmation Screen — Story 4.1 AC2 + Story 4.2 AC1 + Story 15-7 AC2
 *
 * Animated confirmation after successful order creation.
 * Shows "طلبك اتبعت! 🎉" with delivery ETA and navigation options.
 * For COD orders: shows cash amount to prepare (Story 4.2).
 * Story 15-7: Shows policy summary with "اقرأ المزيد" → full-text modal.
 */
import React, { useEffect, useRef, useState } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  StyleSheet,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'
import { usePolicyContent } from '../../hooks/usePolicyContent'
import { PolicyModal } from '../../components/PolicyModal'

export default function OrderConfirmationScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{
    orderId: string
    etaMin: string
    etaMax: string
    firstOrder: string
    paymentMethod: string
    cashAmountDue: string
    scheduledFor: string
    isRecurring: string
  }>()

  const scaleAnim = useRef(new Animated.Value(0)).current
  const fadeAnim = useRef(new Animated.Value(0)).current

  // Story 15-7: policy summary in order confirmation (AC2)
  const [policyModalVisible, setPolicyModalVisible] = useState(false)
  const { policy } = usePolicyContent('failed_delivery_policy')

  useEffect(() => {
    Animated.sequence([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        tension: 60,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start()
  }, [scaleAnim, fadeAnim])

  const isFirstOrder = params.firstOrder === 'true'
  const isCod = params.paymentMethod === 'cash_on_delivery'
  const cashAmount = params.cashAmountDue ? Number(params.cashAmountDue) : 0
  const isScheduled = params.orderId === 'scheduled'
  const isRecurring = params.isRecurring === 'true'

  const scheduledDateLabel = (() => {
    if (!isScheduled || !params.scheduledFor) return ''
    const d = new Date(params.scheduledFor)
    return d.toLocaleString('ar-EG', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    })
  })()

  return (
    <View style={styles.container}>
      {/* Animated confirmation */}
      <Animated.View
        style={[
          styles.animatedContainer,
          {
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        <Text style={styles.emoji}>{isScheduled ? '⏰' : '🎉'}</Text>
        <Text style={styles.title}>{isScheduled ? 'طلبك اتجدول!' : 'طلبك اتبعت!'}</Text>
      </Animated.View>

      <Animated.View style={[styles.detailsContainer, { opacity: fadeAnim }]}>
        {/* Order number */}
        <Text style={styles.orderNumber}>
          رقم الطلب: {params.orderId?.slice(0, 8)}
        </Text>

        {/* ETA or Scheduled time */}
        {isScheduled ? (
          <View style={styles.etaCard} accessibilityLabel={`طلبك مجدول للتسليم ${scheduledDateLabel}`}>
            <Text style={styles.etaLabel}>طلبك مجدول للتسليم</Text>
            <Text style={styles.etaValue}>{scheduledDateLabel}</Text>
            {isRecurring && (
              <Text style={styles.recurringBadge}>🔄 يتكرّر كل أسبوع</Text>
            )}
          </View>
        ) : (
          <View style={styles.etaCard}>
            <Text style={styles.etaLabel}>التوصيل خلال</Text>
            <Text style={styles.etaValue}>
              {params.etaMin}–{params.etaMax} دقيقة
            </Text>
          </View>
        )}

        {/* First order celebration */}
        {isFirstOrder && (
          <View style={styles.firstOrderBanner}>
            <Text style={styles.firstOrderText}>
              🎁 مبروك على أول طلب! التوصيل مجاناً
            </Text>
          </View>
        )}

        {/* COD cash amount banner — Story 4.2 AC1 */}
        {isCod && cashAmount > 0 && (
          <View style={styles.codBanner} accessibilityLabel={`جهّز ${cashAmount.toFixed(2)} جنيه عند الاستلام`}>
            <Text style={styles.codIcon}>💵</Text>
            <Text style={styles.codText}>
              جهّز {cashAmount.toFixed(2)} ج.م عند الاستلام
            </Text>
          </View>
        )}

        {/* Story 15-7: Failed delivery policy summary — AC2 */}
        {policy && (
          <View style={styles.policySummaryCard} accessibilityLabel="سياسة التوصيل">
            <Text style={styles.policySummaryTitle}>سياسة التوصيل</Text>
            <Text style={styles.policySummaryText} numberOfLines={3}>
              {policy.summaryAr}
            </Text>
            <TouchableOpacity
              onPress={() => setPolicyModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="اقرأ المزيد عن سياسة التوصيل"
            >
              <Text style={styles.readMoreLink}>اقرأ المزيد</Text>
            </TouchableOpacity>
          </View>
        )}
        <PolicyModal
          visible={policyModalVisible}
          policy={policy}
          onClose={() => setPolicyModalVisible(false)}
        />

        {/* Navigation buttons */}
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() =>
            isScheduled
              ? router.replace('/(home)/' as never)
              : router.push({ pathname: '/(home)/order/[id]', params: { id: params.orderId ?? '' } } as never)
          }
          accessibilityRole="button"
          accessibilityLabel={isScheduled ? 'الرئيسية' : 'تتبع الطلب'}
        >
          <Text style={styles.primaryButtonText}>{isScheduled ? 'الرئيسية' : 'تتبع الطلب'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => router.replace('/(home)/' as never)}
          accessibilityRole="button"
          accessibilityLabel="الرئيسية"
        >
          <Text style={styles.secondaryButtonText}>الرئيسية</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  animatedContainer: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  emoji: {
    fontSize: 80,
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    textAlign: 'center',
  },
  detailsContainer: {
    width: '100%',
    alignItems: 'center',
  },
  orderNumber: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  etaCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.lg,
    alignItems: 'center',
    width: '100%',
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.outline,
  },
  etaLabel: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    marginBottom: 4,
  },
  etaValue: {
    fontSize: 20,
    fontFamily: 'Tajawal-Bold',
    color: colors.terracottaGold,
    textAlign: 'center',
  },
  recurringBadge: {
    fontSize: 13,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  firstOrderBanner: {
    backgroundColor: colors.terracottaGold + '15',
    borderRadius: 12,
    padding: spacing.md,
    width: '100%',
    marginBottom: spacing.md,
  },
  firstOrderText: {
    fontSize: 14,
    fontFamily: 'Tajawal-Bold',
    color: colors.terracottaGold,
    textAlign: 'center',
  },
  primaryButton: {
    backgroundColor: colors.terracottaGold,
    borderRadius: 12,
    paddingVertical: 16,
    width: '100%',
    alignItems: 'center',
    marginBottom: spacing.sm,
    minHeight: 56,
  },
  primaryButtonText: {
    fontSize: 18,
    fontFamily: 'Tajawal-Bold',
    color: '#fff',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    paddingVertical: 16,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.outline,
    minHeight: 56,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontFamily: 'Tajawal-Medium',
    color: colors.textSecondary,
  },
  codBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.terracottaGold,
    borderRadius: 12,
    padding: spacing.md,
    width: '100%',
    marginBottom: spacing.md,
  },
  codIcon: {
    fontSize: 24,
    marginEnd: 8,
  },
  codText: {
    fontSize: 16,
    fontFamily: 'Tajawal-Bold',
    color: '#fff',
    flex: 1,
  },
  // Story 15-7: policy summary card
  policySummaryCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border ?? '#e5e7eb',
    padding: spacing.md,
    width: '100%',
    marginBottom: spacing.md,
  },
  policySummaryTitle: {
    fontFamily: 'Tajawal-SemiBold',
    fontSize: 13,
    color: colors.textSecondary ?? '#6b7280',
    marginBottom: 4,
    textAlign: 'right',
  },
  policySummaryText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 13,
    color: colors.textPrimary ?? '#1f2937',
    lineHeight: 22,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  readMoreLink: {
    fontFamily: 'Tajawal-Medium',
    fontSize: 12,
    color: colors.terracottaGold ?? '#c2410c',
    textAlign: 'right',
    marginTop: 6,
    textDecorationLine: 'underline',
  },
})
