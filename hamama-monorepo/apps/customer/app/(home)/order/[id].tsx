/**
 * Order Detail / Tracking Screen — Story 4.2 AC4 + Story 4.4: Order Cancellation + Story 4.5: Real-Time Tracking + Story 7.1: Driver Identity Card + Story 7.4: First-Order DelightMoment
 *
 * Displays order status stepper (OrderStatusTracker), items summary, delivery info.
 * Shows COD badge for cash on delivery orders.
 * Shows cancel button for pending orders (Story 4.4).
 * Polls tracking endpoint every 30s via useOrderTracking (Story 4.5).
 * Shows DriverIdentityCard once a driver is assigned (Story 7.1).
 * Shows DeliveryDelightOverlay once on first delivered order (Story 7.4).
 */
import React from 'react'
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Linking,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { useOrderDetail } from '../../../hooks/useOrderDetail'
import { useCancelOrder } from '../../../hooks/useCancelOrder'
import { useOrderTracking } from '../../../hooks/useOrderTracking'
import { useCallDriver } from '../../../hooks/useCallDriver'
import { OrderStatusTracker } from '../../../components/OrderStatusTracker'
import { DriverIdentityCard } from '../../../components/DriverIdentityCard'
import { DeliveryDelightOverlay } from '../../../components/DeliveryDelightOverlay'

const STATUS_LABELS: Record<string, string> = {
  pending: 'في الانتظار',
  accepted: 'تم القبول',
  preparing: 'جاري التحضير',
  ready: 'جاهز',
  picked_up: 'في الطريق',
  delivered: 'تم التوصيل',
  cancelled: 'ملغي',
  payment_failed: 'فشل الدفع',
}

const SUPPORT_PHONE = 'tel:+201000000000'

const CANCELLABLE_STATUSES = ['pending'] as const
const BLOCKED_STATUSES = ['accepted', 'preparing', 'ready', 'picked_up'] as const

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { data: order, isLoading, error } = useOrderDetail(id)
  const { data: tracking } = useOrderTracking(id)
  const { mutate: doCancel, isPending: isCancelling } = useCancelOrder(id ?? '')
  const { refetch: fetchCallInfo, isFetching: isCallLoading } = useCallDriver(id)

  // Story 7.4: derive customer display name from Firebase auth
  const customerName =
    getAuth().currentUser?.displayName?.split(' ')[0] ?? 'عميلنا'

  function handleCancelTap() {
    Alert.alert(
      'عايز تلغي الطلب؟',
      undefined,
      [
        { text: 'لأ، رجّع', style: 'cancel' },
        {
          text: 'إلغاء الطلب',
          style: 'destructive',
          onPress: () =>
            doCancel(undefined, {
              onError: () =>
                Alert.alert(
                  'تعذر الإلغاء',
                  'مش قادرين يلغوا الطلب دلوقتي. حاول مرة ثانية أو تواصل مع الدعم.',
                ),
            }),
        },
      ],
    )
  }

  /**
   * Story 7.1 AC2 — fetch masked call info, then show fallback alert.
   * Never dials driver's real number.
   */
  async function handleCallPress() {
    const result = await fetchCallInfo()
    const callData = result.data
    if (!callData) {
      Alert.alert('تعذر الاتصال', 'حاول مرة ثانية أو تواصل مع الدعم.')
      return
    }
    if (callData.fallback) {
      Alert.alert(
        'اتصال بالسائق',
        callData.fallbackNote,
        [
          { text: 'إلغاء', style: 'cancel' },
          {
            text: 'تواصل مع الدعم',
            onPress: () => Linking.openURL(SUPPORT_PHONE),
          },
        ],
      )
    }
  }

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.terracottaGold} />
        <Text style={styles.loadingText}>جاري تحميل الطلب...</Text>
      </View>
    )
  }

  if (error || !order) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>تعذر تحميل بيانات الطلب</Text>
      </View>
    )
  }

  const isCod = order.paymentMethod === 'cash_on_delivery'
  const statusLabel = STATUS_LABELS[order.status] ?? order.status

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      {/* Story 7.4: First-order delight overlay — renders above all content via Modal */}
      {order.firstOrderDelight?.eligible && id && (
        <DeliveryDelightOverlay
          customerName={customerName}
          delight={order.firstOrderDelight}
          orderId={id}
        />
      )}

      {/* Real-Time Order Status Tracker — Story 4.5 */}
      <OrderStatusTracker
        status={(tracking?.status ?? order.status) as any}
        etaMin={tracking?.etaMin ?? 20}
        etaMax={tracking?.etaMax ?? 35}
      />

      {/* Story 15-1: Payment failure banner — shown when payment gateway failed all retries */}
      {order.status === 'payment_failed' && (
        <View style={styles.paymentFailedBanner} accessibilityRole="alert">
          <Text style={styles.paymentFailedIcon}>❌</Text>
          <View style={styles.paymentFailedTextContainer}>
            <Text style={styles.paymentFailedTitle}>فشل تأكيد الدفع</Text>
            <Text style={styles.paymentFailedBody}>
              لم يتم تأكيد الدفع — حاول مرة أخرى أو اختر طريقة دفع مختلفة
            </Text>
          </View>
          <TouchableOpacity
            style={styles.paymentRetryButton}
            onPress={() => router.replace('/(home)/checkout')}
            accessibilityRole="button"
            accessibilityLabel="حاول مرة أخرى"
          >
            <Text style={styles.paymentRetryButtonText}>حاول مرة أخرى</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Driver Identity Card — Story 7.1 AC1/AC5: shown once driver is assigned */}
      {tracking?.driverIdentity && (
        <DriverIdentityCard
          identity={tracking.driverIdentity}
          onCallPress={handleCallPress}
          isCallLoading={isCallLoading}
        />
      )}

      {/* Story 13-1: Live map CTA — shown when driver has picked up the order */}
      {order.status === 'picked_up' && (
        <TouchableOpacity
          style={styles.trackMapButton}
          onPress={() =>
            router.push({
              pathname: '/(home)/track-map',
              params: {
                orderId: order.id,
                deliveryLat: String(order.deliveryAddress?.lat ?? 30.05),
                deliveryLng: String(order.deliveryAddress?.lng ?? 31.25),
              },
            })
          }
          accessibilityRole="button"
          accessibilityLabel="تابع الدرايفر على الخريطة"
        >
          <Text style={styles.trackMapButtonText}>تابع الدرايفر على الخريطة ←</Text>
        </TouchableOpacity>
      )}

      {/* COD Badge — AC4 */}
      {isCod && (
        <View
          style={styles.codBadge}
          accessibilityLabel={`كاش عند الاستلام — جهّز ${order.cashCollection.amountDue.toFixed(2)} ج.م`}
        >
          <Text style={styles.codBadgeIcon}>💵</Text>
          <Text style={styles.codBadgeText}>
            كاش عند الاستلام — جهّز {order.cashCollection.amountDue.toFixed(2)} ج.م
          </Text>
        </View>
      )}

      {/* Order number & date */}
      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>رقم الطلب:</Text>
        <Text style={styles.infoValue}>{order.id.slice(0, 8)}</Text>
      </View>
      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>التاريخ:</Text>
        <Text style={styles.infoValue}>
          {new Date(order.createdAt).toLocaleDateString('ar-EG')}
        </Text>
      </View>

      {/* Items summary */}
      <Text style={styles.sectionTitle}>العناصر</Text>
      {order.items.map((item) => (
        <View key={item.productId} style={styles.itemRow}>
          <View style={styles.itemInfo}>
            <Text style={styles.itemName}>{item.productName}</Text>
            <Text style={styles.itemMerchant}>{item.merchantName}</Text>
          </View>
          <View style={styles.itemPricing}>
            <Text style={styles.itemQty}>×{item.quantity}</Text>
            <Text style={styles.itemPrice}>
              {(item.unitPrice * item.quantity).toFixed(2)} ج.م
            </Text>
          </View>
        </View>
      ))}

      {/* Delivery fee */}
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>التوصيل:</Text>
        <Text style={styles.summaryValue}>
          {order.deliveryFee === 0 ? 'مجاناً 🎁' : `${order.deliveryFee.toFixed(2)} ج.م`}
        </Text>
      </View>

      {/* Total */}
      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>الإجمالي:</Text>
        <Text style={styles.totalAmount}>{order.totalAmount.toFixed(2)} ج.م</Text>
      </View>

      {/* Cancel section — Story 4.4 */}
      {CANCELLABLE_STATUSES.includes(order.status as typeof CANCELLABLE_STATUSES[number]) && (
        <TouchableOpacity
          style={[styles.cancelButton, isCancelling && styles.cancelButtonDisabled]}
          onPress={handleCancelTap}
          disabled={isCancelling}
          accessibilityLabel="إلغاء الطلب"
        >
          <Text style={styles.cancelButtonText}>
            {isCancelling ? 'جاري الإلغاء...' : 'إلغاء الطلب'}
          </Text>
        </TouchableOpacity>
      )}

      {BLOCKED_STATUSES.includes(order.status as typeof BLOCKED_STATUSES[number]) && (
        <View style={styles.cancelBlockedSection}>
          <Text style={styles.cancelBlockedText}>
            مش ممكن تلغي — التاجر قبل الأوردر بالفعل
          </Text>
          <TouchableOpacity
            style={styles.supportButton}
            onPress={() => Linking.openURL(SUPPORT_PHONE)}
            accessibilityLabel="تواصل مع الدعم"
          >
            <Text style={styles.supportButtonText}>تواصل مع الدعم</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
  },
  errorText: {
    fontSize: 16,
    fontFamily: 'Tajawal-Medium',
    color: colors.error,
    textAlign: 'center',
  },
  statusCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.lg,
    alignItems: 'center',
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.outline,
  },
  statusLabel: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    marginBottom: 4,
  },
  statusValue: {
    fontSize: 22,
    fontFamily: 'Tajawal-Bold',
    color: colors.terracottaGold,
  },
  codBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceVariant,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  codBadgeIcon: {
    fontSize: 20,
    marginEnd: 8,
  },
  codBadgeText: {
    fontSize: 14,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    flex: 1,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  infoLabel: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
  },
  infoValue: {
    fontSize: 14,
    fontFamily: 'Tajawal-Medium',
    color: colors.text,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.xs,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 14,
    fontFamily: 'Tajawal-Medium',
    color: colors.text,
  },
  itemMerchant: {
    fontSize: 12,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    marginTop: 2,
  },
  itemPricing: {
    alignItems: 'flex-end',
  },
  itemQty: {
    fontSize: 12,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
  },
  itemPrice: {
    fontSize: 14,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    marginTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.outline,
  },
  summaryLabel: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
  },
  summaryValue: {
    fontSize: 14,
    fontFamily: 'Tajawal-Medium',
    color: colors.text,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    marginTop: spacing.xs,
    borderTopWidth: 2,
    borderTopColor: colors.text,
  },
  totalLabel: {
    fontSize: 18,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
  },
  totalAmount: {
    fontSize: 18,
    fontFamily: 'Tajawal-Bold',
    color: colors.terracottaGold,
  },
  // ─── Story 4.4: Cancel section ────────────────────────────────────────────
  cancelButton: {
    backgroundColor: '#C0392B',
    borderRadius: 12,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  cancelButtonDisabled: {
    opacity: 0.6,
  },
  cancelButtonText: {
    fontSize: 16,
    fontFamily: 'Tajawal-Bold',
    color: '#FFFFFF',
  },
  // ─── Story 13-1: Track map CTA ────────────────────────────────────────────
  trackMapButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  trackMapButtonText: {
    fontSize: 16,
    fontFamily: 'Tajawal-Bold',
    color: '#FFFFFF',
  },
  cancelBlockedSection: {
    marginTop: spacing.lg,
    alignItems: 'center',
  },
  cancelBlockedText: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  supportButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  supportButtonText: {
    fontSize: 14,
    fontFamily: 'Tajawal-Medium',
    color: colors.terracottaGold,
    textDecorationLine: 'underline',
  },
  // ─── Story 15-1: Payment failure banner ───────────────────────────────────
  paymentFailedBanner: {
    backgroundColor: '#FDECEA',
    borderRadius: 12,
    padding: spacing.md,
    marginTop: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E53935',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  paymentFailedIcon: {
    fontSize: 20,
    marginTop: 2,
  },
  paymentFailedTextContainer: {
    flex: 1,
  },
  paymentFailedTitle: {
    fontSize: 16,
    fontFamily: 'Tajawal-Bold',
    color: '#C62828',
    marginBottom: 2,
  },
  paymentFailedBody: {
    fontSize: 13,
    fontFamily: 'Tajawal-Regular',
    color: '#B71C1C',
    lineHeight: 20,
  },
  paymentRetryButton: {
    backgroundColor: '#E53935',
    borderRadius: 8,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignSelf: 'center',
    marginTop: spacing.xs,
  },
  paymentRetryButtonText: {
    fontSize: 13,
    fontFamily: 'Tajawal-Bold',
    color: '#FFFFFF',
  },
})
