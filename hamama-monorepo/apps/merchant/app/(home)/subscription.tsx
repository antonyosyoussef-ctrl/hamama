/**
 * MerchantSubscriptionScreen — Story 8.2: Subscription Tier Display & Feature Comparison
 *
 * Shows:
 *   - Current tier highlighted with renewal/trial remaining date (AC1)
 *   - Comparison table: product limit, commission rate, priority listing (AC2)
 *   - "ترقية للبريميوم" CTA for trial/basic merchants (AC3)
 *   - Opens Paymob payment sheet on CTA tap (AC4)
 *   - Skeleton loading state and Arabic empty state
 *
 * AC5: Tier updates on refresh (pull-to-refresh).
 * AC6: Does not interfere with order screens.
 *
 * NFR-05.1: All UI strings in Arabic (ar-EG).
 * NFR-05.3: Minimum touch target 48dp.
 */
import React, { useCallback, useEffect, useState } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Linking,
  Alert,
} from 'react-native'
import * as Sentry from '@sentry/react-native'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import {
  getMerchantSubscription,
  initiateSubscriptionUpgrade,
} from '@hamama/api-client'
import type { MerchantSubscriptionResponse, TierDetails } from '@hamama/shared-types'

// ─── Constants ────────────────────────────────────────────────────────────────

const TERRACOTTA_GOLD = '#C17D3C'
const PREMIUM_COLOR = '#8B5E3C'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDaysRemaining(days: number | null): string {
  if (days === null) return ''
  if (days <= 0) return 'منتهي'
  if (days === 1) return 'يوم واحد متبقي'
  if (days === 2) return 'يومان متبقيان'
  if (days <= 10) return `${days} أيام متبقية`
  return `${days} يوم متبقي`
}

function tierBadgeLabel(tier: string): string {
  if (tier === 'trial') return '🟡 تجريبي 7 أيام'
  if (tier === 'basic') return '🔵 أساسي'
  if (tier === 'premium') return '⭐ بريميوم'
  return tier
}

function commissionLabel(rate: number): string {
  return `${rate}٪`
}

function productLimitLabel(limit: number | null): string {
  return limit === null ? 'غير محدود' : `${limit} منتج`
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function SkeletonBox({ width, height }: { width: number | string; height: number }) {
  return (
    <View
      style={[
        styles.skeleton,
        { width: width as number, height },
      ]}
    />
  )
}

function SubscriptionSkeleton() {
  return (
    <View style={styles.skeletonContainer}>
      <SkeletonBox width="60%" height={28} />
      <SkeletonBox width="40%" height={20} />
      <View style={{ height: spacing.lg }} />
      <SkeletonBox width="100%" height={120} />
      <View style={{ height: spacing.md }} />
      <SkeletonBox width="100%" height={48} />
    </View>
  )
}

// ─── Comparison Table ─────────────────────────────────────────────────────────

interface ComparisonTableProps {
  tiers: TierDetails[]
  currentTier: string
}

function ComparisonTable({ tiers, currentTier }: ComparisonTableProps) {
  return (
    <View style={styles.tableContainer}>
      {/* Header row */}
      <View style={styles.tableRow}>
        <View style={[styles.tableCell, styles.tableLabelCell]}>
          <Text style={styles.tableHeaderText}>{'الميزة'}</Text>
        </View>
        {tiers.map((t) => (
          <View
            key={t.tier}
            style={[
              styles.tableCell,
              t.tier === currentTier && styles.tableCellHighlighted,
            ]}
          >
            <Text
              style={[
                styles.tableHeaderText,
                t.tier === 'premium' && { color: PREMIUM_COLOR },
              ]}
            >
              {t.labelAr}
            </Text>
          </View>
        ))}
      </View>

      {/* Product limit row */}
      <View style={styles.tableRow}>
        <View style={[styles.tableCell, styles.tableLabelCell]}>
          <Text style={styles.tableLabelText}>{'عدد المنتجات'}</Text>
        </View>
        {tiers.map((t) => (
          <View
            key={t.tier}
            style={[
              styles.tableCell,
              t.tier === currentTier && styles.tableCellHighlighted,
            ]}
          >
            <Text style={styles.tableValueText}>
              {productLimitLabel(t.productLimit)}
            </Text>
          </View>
        ))}
      </View>

      {/* Commission rate row */}
      <View style={styles.tableRow}>
        <View style={[styles.tableCell, styles.tableLabelCell]}>
          <Text style={styles.tableLabelText}>{'عمولة المنصة'}</Text>
        </View>
        {tiers.map((t) => (
          <View
            key={t.tier}
            style={[
              styles.tableCell,
              t.tier === currentTier && styles.tableCellHighlighted,
            ]}
          >
            <Text style={styles.tableValueText}>
              {commissionLabel(t.commissionRatePct)}
            </Text>
          </View>
        ))}
      </View>

      {/* Priority listing row */}
      <View style={[styles.tableRow, styles.tableRowLast]}>
        <View style={[styles.tableCell, styles.tableLabelCell]}>
          <Text style={styles.tableLabelText}>{'أولوية الظهور'}</Text>
        </View>
        {tiers.map((t) => (
          <View
            key={t.tier}
            style={[
              styles.tableCell,
              t.tier === currentTier && styles.tableCellHighlighted,
            ]}
          >
            <Text style={styles.tableValueText}>
              {t.priorityListing ? '✅' : '—'}
            </Text>
          </View>
        ))}
      </View>
    </View>
  )
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function MerchantSubscriptionScreen() {
  const [data, setData] = useState<MerchantSubscriptionResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [upgrading, setUpgrading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // ── Fetch ────────────────────────────────────────────────────────────────

  const fetchSubscription = useCallback(async () => {
    try {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) return
      const idToken = await user.getIdToken()
      const result = await getMerchantSubscription(idToken)
      setData(result)
      setError(null)
    } catch (err) {
      Sentry.captureException(err)
      setError('حدث خطأ في تحميل بيانات الاشتراك')
    }
  }, [])

  useEffect(() => {
    setLoading(true)
    fetchSubscription().finally(() => setLoading(false))
  }, [fetchSubscription])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await fetchSubscription()
    setRefreshing(false)
  }, [fetchSubscription])

  // ── Upgrade handler ──────────────────────────────────────────────────────

  const handleUpgrade = useCallback(async () => {
    if (upgrading) return
    setUpgrading(true)
    try {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) return
      const idToken = await user.getIdToken()
      const result = await initiateSubscriptionUpgrade(idToken)

      // Build the Paymob payment URL from the token (using the iframe URL pattern)
      const paymobUrl = `https://accept.paymob.com/api/acceptance/iframes/${
        process.env['EXPO_PUBLIC_PAYMOB_IFRAME_ID'] ?? ''
      }?payment_token=${result.paymentToken}`

      // Open in device browser; when payment completes Paymob will call webhook
      await Linking.openURL(paymobUrl)
    } catch (err) {
      Sentry.captureException(err)
      Alert.alert(
        'خطأ',
        'تعذّر بدء عملية الدفع. حاول مجدداً.',
        [{ text: 'تمام', style: 'default' }],
      )
    } finally {
      setUpgrading(false)
    }
  }, [upgrading])

  // ── Render ───────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <View style={styles.container}>
        <SubscriptionSkeleton />
      </View>
    )
  }

  if (error || !data) {
    return (
      <View style={styles.centeredContainer}>
        <Text style={styles.errorText}>{error ?? 'حدث خطأ غير متوقع'}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={onRefresh}
          accessibilityLabel="إعادة المحاولة"
          accessibilityRole="button"
        >
          <Text style={styles.retryButtonText}>{'إعادة المحاولة'}</Text>
        </TouchableOpacity>
      </View>
    )
  }

  const daysLabel = formatDaysRemaining(data.daysRemaining)

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={TERRACOTTA_GOLD}
        />
      }
    >
      {/* ─── Current Tier Card ─────────────────────────────────────────── */}
      <View style={styles.tierCard}>
        <Text style={styles.tierCardLabel}>{'اشتراكك الحالي'}</Text>
        <Text style={styles.tierBadge}>{tierBadgeLabel(data.currentTier)}</Text>
        {daysLabel ? (
          <Text
            style={[
              styles.renewalText,
              data.daysRemaining !== null && data.daysRemaining <= 2 && styles.renewalTextUrgent,
            ]}
          >
            {daysLabel}
          </Text>
        ) : null}
      </View>

      {/* ─── Comparison Table ──────────────────────────────────────────── */}
      <Text style={styles.sectionTitle}>{'مقارنة الباقات'}</Text>
      <ComparisonTable tiers={data.tiers} currentTier={data.currentTier} />

      {/* ─── Upgrade CTA ───────────────────────────────────────────────── */}
      {data.canUpgrade && (
        <TouchableOpacity
          style={[styles.upgradeButton, upgrading && styles.upgradeButtonDisabled]}
          onPress={handleUpgrade}
          disabled={upgrading}
          accessibilityLabel="ترقية للبريميوم"
          accessibilityRole="button"
          accessibilityState={{ disabled: upgrading }}
        >
          {upgrading ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={styles.upgradeButtonText}>{'⭐ ترقية للبريميوم'}</Text>
          )}
        </TouchableOpacity>
      )}

      {/* Already premium message */}
      {data.currentTier === 'premium' && data.status === 'active' && (
        <View style={styles.premiumBanner}>
          <Text style={styles.premiumBannerText}>
            {'أنت مشترك في الباقة البريميوم 🎉'}
          </Text>
        </View>
      )}
    </ScrollView>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contentContainer: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  centeredContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  // ── Skeleton ──────────────────────────────────────────────────────────────
  skeletonContainer: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  skeleton: {
    backgroundColor: colors.border,
    borderRadius: 6,
  },
  // ── Tier card ─────────────────────────────────────────────────────────────
  tierCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 2,
    borderColor: TERRACOTTA_GOLD,
    alignItems: 'flex-start',
  },
  tierCardLabel: {
    color: colors.textSecondary,
    fontSize: 13,
    marginBottom: spacing.xs,
  },
  tierBadge: {
    color: colors.text,
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: spacing.xs,
  },
  renewalText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  renewalTextUrgent: {
    color: '#C0392B',
    fontWeight: 'bold',
  },
  // ── Section title ──────────────────────────────────────────────────────────
  sectionTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: spacing.sm,
    textAlign: 'right',
  },
  // ── Comparison table ───────────────────────────────────────────────────────
  tableContainer: {
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tableRowLast: {
    borderBottomWidth: 0,
  },
  tableCell: {
    flex: 1,
    padding: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  tableLabelCell: {
    flex: 1.2,
    alignItems: 'flex-end',
    backgroundColor: colors.surface,
  },
  tableCellHighlighted: {
    backgroundColor: '#FFF8EE',
  },
  tableHeaderText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  tableLabelText: {
    color: colors.textSecondary,
    fontSize: 12,
    textAlign: 'right',
  },
  tableValueText: {
    color: colors.text,
    fontSize: 13,
    textAlign: 'center',
  },
  // ── Upgrade CTA ───────────────────────────────────────────────────────────
  upgradeButton: {
    backgroundColor: PREMIUM_COLOR,
    borderRadius: 12,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  upgradeButtonDisabled: {
    opacity: 0.6,
  },
  upgradeButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  // ── Premium banner ────────────────────────────────────────────────────────
  premiumBanner: {
    backgroundColor: '#F0E8FF',
    borderRadius: 10,
    padding: spacing.md,
    alignItems: 'center',
  },
  premiumBannerText: {
    color: PREMIUM_COLOR,
    fontSize: 15,
    fontWeight: '700',
  },
  // ── Error ─────────────────────────────────────────────────────────────────
  errorText: {
    color: colors.error,
    fontSize: 15,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  retryButton: {
    backgroundColor: TERRACOTTA_GOLD,
    borderRadius: 10,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
})
