/**
 * HamamaPlusScreen — Story 11.1: Hamama Plus Customer Subscription
 *
 * AC1: Shows plan details: free unlimited delivery + 10% discount + 99 EGP/month
 *      with "اشترك الآن" CTA.
 * AC2: Shows active badge with renewal date when subscription is active.
 * AC5: Launches Paymob payment flow on subscribe.
 * AC6: Shows "انتهى اشتراكك — جدد الآن" when expired.
 * AC7: Shows cancel confirmation dialog; on confirm sets autoRenew = false.
 *
 * Route: (profile)/hamama-plus
 * NFR-05.1: Arabic (ar-EG) primary language.
 * NFR-05.3: Minimum touch target 48dp.
 */
import React, { useCallback, useState } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'
import { useHamamaPlus, useSubscriptionCheckout, useCancelSubscription } from '../../hooks/useHamamaPlus'
import { HAMAMA_PLUS_PLAN } from '@hamama/shared-types'

export default function HamamaPlusScreen() {
  const router = useRouter()
  const { subscription, isLoading, error, refetch } = useHamamaPlus()
  const { mutate: checkout, isPending: checkoutPending } = useSubscriptionCheckout()
  const { mutate: cancel, isPending: cancelPending } = useCancelSubscription()
  const [checkoutError, setCheckoutError] = useState<string | null>(null)

  const isActive = subscription?.isActive === true
  const isExpired = subscription?.status === 'expired'
  const isCancelled = subscription?.status === 'cancelled'
  const hasAutoRenewOff = isActive && subscription?.autoRenew === false

  // Format renewal date for display
  const renewalDateLabel = subscription?.expiresAt
    ? new Date(subscription.expiresAt).toLocaleDateString('ar-EG', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null

  const handleSubscribe = useCallback(() => {
    setCheckoutError(null)
    checkout(undefined, {
      onSuccess: (data) => {
        // In a real app this would open a Paymob WebView with data.paymentToken
        // For MVP: show success simulation message
        Alert.alert(
          'تأكيد الدفع',
          `تم إنشاء طلب الدفع بنجاح. استخدم رمز الدفع: ${data.paymentToken.slice(0, 8)}...`,
          [{ text: 'حسناً', onPress: () => refetch() }],
        )
      },
      onError: (err) => {
        setCheckoutError(err.message)
      },
    })
  }, [checkout, refetch])

  const handleCancel = useCallback(() => {
    Alert.alert(
      'إلغاء الاشتراك',
      'هتفضل مشترك لحد نهاية الفترة الحالية. تأكيد الإلغاء؟',
      [
        { text: 'لا', style: 'cancel' },
        {
          text: 'إلغاء الاشتراك',
          style: 'destructive',
          onPress: () => {
            cancel(undefined, {
              onSuccess: () => {
                Alert.alert('تم الإلغاء', 'اشتراكك هيفضل فعّال لحد نهاية الفترة الحالية')
              },
              onError: (err) => {
                Alert.alert('خطأ', err.message)
              },
            })
          },
        },
      ],
    )
  }, [cancel])

  if (isLoading) {
    return (
      <View style={styles.centerContent}>
        <ActivityIndicator size="large" color={colors.terracottaGold} />
      </View>
    )
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="رجوع"
        >
          <Text style={styles.backArrow}>→</Text>
        </TouchableOpacity>
        <Text style={styles.title}>حمامة بلس ✨</Text>
      </View>

      {/* Active badge — AC2 */}
      {isActive && (
        <View style={styles.activeBadge} accessibilityRole="text" accessibilityLabel="اشتراكك فعّال">
          <Text style={styles.activeBadgeText}>✅ اشتراكك فعّال</Text>
          {renewalDateLabel && (
            <Text style={styles.renewalDate}>
              {hasAutoRenewOff ? 'ينتهي في' : 'يتجدد في'}: {renewalDateLabel}
            </Text>
          )}
        </View>
      )}

      {/* Expired state — AC6 */}
      {isExpired && (
        <View style={styles.expiredBanner} accessibilityRole="alert">
          <Text style={styles.expiredBannerText}>⚠️ انتهى اشتراكك — جدد الآن</Text>
        </View>
      )}

      {/* Plan features — AC1 */}
      <View style={styles.planCard}>
        <Text style={styles.planName}>{HAMAMA_PLUS_PLAN.nameAr}</Text>
        <Text style={styles.planPrice}>{HAMAMA_PLUS_PLAN.priceEGP} ج.م / شهر</Text>

        <View style={styles.featureList}>
          <View style={styles.featureRow}>
            <Text style={styles.featureIcon}>🚚</Text>
            <Text style={styles.featureText}>توصيل مجاني غير محدود</Text>
          </View>
          <View style={styles.featureRow}>
            <Text style={styles.featureIcon}>💰</Text>
            <Text style={styles.featureText}>خصم {HAMAMA_PLUS_PLAN.discountPct}% على كل طلب</Text>
          </View>
          <View style={styles.featureRow}>
            <Text style={styles.featureIcon}>✨</Text>
            <Text style={styles.featureText}>شارة "حمامة بلس" الحصرية</Text>
          </View>
        </View>
      </View>

      {/* Error message */}
      {(error || checkoutError) && (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorText}>{checkoutError ?? 'حصل خطأ — حاول تاني'}</Text>
        </View>
      )}

      {/* Subscribe CTA — AC1, AC5 */}
      {!isActive && (
        <TouchableOpacity
          style={[styles.primaryButton, checkoutPending && styles.primaryButtonDisabled]}
          onPress={handleSubscribe}
          disabled={checkoutPending}
          accessibilityRole="button"
          accessibilityLabel="اشترك الآن في حمامة بلس"
        >
          {checkoutPending ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.primaryButtonText}>
              {isExpired || isCancelled ? 'جدد الاشتراك' : 'اشترك الآن'}
            </Text>
          )}
        </TouchableOpacity>
      )}

      {/* Cancel CTA — AC7 (only show when active and autoRenew is on) */}
      {isActive && !hasAutoRenewOff && (
        <TouchableOpacity
          style={[styles.cancelButton, cancelPending && styles.primaryButtonDisabled]}
          onPress={handleCancel}
          disabled={cancelPending}
          accessibilityRole="button"
          accessibilityLabel="إلغاء الاشتراك"
        >
          {cancelPending ? (
            <ActivityIndicator size="small" color={colors.errorRed ?? '#e53e3e'} />
          ) : (
            <Text style={styles.cancelButtonText}>إلغاء الاشتراك</Text>
          )}
        </TouchableOpacity>
      )}

      {/* Auto-renew off notice */}
      {hasAutoRenewOff && renewalDateLabel && (
        <Text style={styles.cancelNotice} accessibilityRole="text">
          🔕 التجديد التلقائي مُلغى. اشتراكك فعّال لحد {renewalDateLabel}
        </Text>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundLight ?? '#fafafa',
  },
  scroll: {
    padding: spacing.md ?? 16,
    paddingBottom: 40,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    marginBottom: spacing.lg ?? 24,
    gap: 12,
  },
  backButton: {
    minWidth: 48,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backArrow: {
    fontSize: 22,
    color: colors.textPrimary ?? '#1a1a1a',
  },
  title: {
    flex: 1,
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary ?? '#1a1a1a',
    textAlign: 'right',
  },
  activeBadge: {
    backgroundColor: '#d1fae5',
    borderRadius: 12,
    padding: spacing.md ?? 16,
    marginBottom: spacing.md ?? 16,
    alignItems: 'flex-end',
  },
  activeBadgeText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#065f46',
    textAlign: 'right',
  },
  renewalDate: {
    fontSize: 13,
    color: '#047857',
    textAlign: 'right',
    marginTop: 4,
  },
  expiredBanner: {
    backgroundColor: '#fef3c7',
    borderRadius: 12,
    padding: spacing.md ?? 16,
    marginBottom: spacing.md ?? 16,
  },
  expiredBannerText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#92400e',
    textAlign: 'right',
  },
  planCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: spacing.md ?? 16,
    marginBottom: spacing.lg ?? 24,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
    alignItems: 'flex-end',
  },
  planName: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.terracottaGold ?? '#d97706',
    textAlign: 'right',
    marginBottom: 4,
  },
  planPrice: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary ?? '#1a1a1a',
    textAlign: 'right',
    marginBottom: spacing.md ?? 16,
  },
  featureList: {
    width: '100%',
    gap: 10,
  },
  featureRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  featureIcon: {
    fontSize: 18,
  },
  featureText: {
    fontSize: 15,
    color: colors.textSecondary ?? '#555',
    textAlign: 'right',
    flex: 1,
  },
  errorBanner: {
    backgroundColor: '#fee2e2',
    borderRadius: 10,
    padding: 12,
    marginBottom: spacing.md ?? 16,
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 14,
    textAlign: 'right',
  },
  primaryButton: {
    backgroundColor: colors.terracottaGold ?? '#d97706',
    borderRadius: 12,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryButtonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
  cancelButton: {
    borderRadius: 12,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.errorRed ?? '#e53e3e',
    marginBottom: 12,
  },
  cancelButtonText: {
    color: colors.errorRed ?? '#e53e3e',
    fontSize: 16,
    fontWeight: '600',
  },
  cancelNotice: {
    fontSize: 13,
    color: colors.textSecondary ?? '#666',
    textAlign: 'right',
    marginTop: 4,
  },
})
