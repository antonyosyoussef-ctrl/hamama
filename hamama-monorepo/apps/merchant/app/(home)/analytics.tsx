/**
 * AnalyticsScreen — Story 13-2: Merchant Analytics Dashboard
 *
 * Shows:
 *   - Period selector: ٧ أيام / ٣٠ يوم / ٩٠ يوم
 *   - Daily revenue bar chart (victory-native)
 *   - Delta badge vs prior period
 *   - Peak hours heatmap (7×24 grid)
 *   - Top 10 products ranked list
 *
 * NFR-05.1: Arabic primary language. RTL.
 */
import React, { useState, useEffect, useCallback } from 'react'
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { getMerchantAnalytics } from '@hamama/api-client'
import type { AnalyticsPeriodDays, MerchantAnalyticsSummary } from '@hamama/shared-types'

const PERIOD_OPTIONS: { label: string; days: AnalyticsPeriodDays }[] = [
  { label: '٧ أيام', days: 7 },
  { label: '٣٠ يوم', days: 30 },
  { label: '٩٠ يوم', days: 90 },
]

const DAYS_OF_WEEK_AR = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']

export default function AnalyticsScreen() {
  const [selectedDays, setSelectedDays] = useState<AnalyticsPeriodDays>(30)
  const [analytics, setAnalytics] = useState<MerchantAnalyticsSummary | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchAnalytics = useCallback(async (days: AnalyticsPeriodDays) => {
    setIsLoading(true)
    setError(null)
    try {
      const idToken = await getAuth().currentUser?.getIdToken()
      if (!idToken) throw new Error('No session')
      const data = await getMerchantAnalytics(idToken, days)
      setAnalytics(data)
    } catch {
      setError('تعذر تحميل البيانات. حاول مرة أخرى.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchAnalytics(selectedDays)
  }, [selectedDays, fetchAnalytics])

  const handlePeriodSelect = (days: AnalyticsPeriodDays) => {
    setSelectedDays(days)
  }

  // Peak hours: max avgOrders value for color scaling
  const maxPeakAvg =
    analytics?.peakHours.reduce((m, s) => Math.max(m, s.avgOrders), 0) ?? 1

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      {/* Header */}
      <Text style={styles.pageTitle}>تحليلات</Text>

      {/* Period chips */}
      <View style={styles.periodRow}>
        {PERIOD_OPTIONS.map((opt) => (
          <TouchableOpacity
            key={opt.days}
            style={[styles.periodChip, selectedDays === opt.days && styles.periodChipActive]}
            onPress={() => handlePeriodSelect(opt.days)}
            accessibilityRole="button"
            accessibilityLabel={opt.label}
            accessibilityState={{ selected: selectedDays === opt.days }}
          >
            <Text
              style={[
                styles.periodChipText,
                selectedDays === opt.days && styles.periodChipTextActive,
              ]}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading && (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>جاري التحميل...</Text>
        </View>
      )}

      {!isLoading && error && (
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => fetchAnalytics(selectedDays)}
            accessibilityRole="button"
          >
            <Text style={styles.retryBtnText}>إعادة المحاولة</Text>
          </TouchableOpacity>
        </View>
      )}

      {!isLoading && analytics && (
        <>
          {/* Summary cards */}
          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>
                {analytics.totalRevenueEgp.toFixed(0)} ج.م
              </Text>
              <Text style={styles.summaryLabel}>إجمالي الإيرادات</Text>
              {analytics.deltaRevenuePct !== null && (
                <Text
                  style={[
                    styles.deltaText,
                    analytics.deltaRevenuePct >= 0 ? styles.deltaPositive : styles.deltaNegative,
                  ]}
                >
                  {analytics.deltaRevenuePct >= 0 ? '↑' : '↓'} {Math.abs(analytics.deltaRevenuePct)}% عن الفترة اللي فاتت
                </Text>
              )}
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>{analytics.totalOrders}</Text>
              <Text style={styles.summaryLabel}>إجمالي الطلبات</Text>
            </View>
          </View>

          {/* Daily revenue bars — simple native bars (no external chart lib) */}
          <Text style={styles.sectionTitle}>الإيرادات اليومية</Text>
          <View style={styles.barsContainer}>
            {analytics.dailyRevenue.length === 0 ? (
              <Text style={styles.emptyText}>لا توجد بيانات للفترة دي</Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.barsInner}>
                  {analytics.dailyRevenue.map((d) => {
                    const maxRevenue = Math.max(
                      ...analytics.dailyRevenue.map((r) => r.revenueEgp),
                      1,
                    )
                    const heightPct = d.revenueEgp / maxRevenue
                    return (
                      <View key={d.date} style={styles.barWrapper}>
                        <Text style={styles.barValueText}>
                          {d.revenueEgp > 0 ? `${Math.round(d.revenueEgp)}` : ''}
                        </Text>
                        <View
                          style={[
                            styles.bar,
                            { height: Math.max(4, Math.round(heightPct * 80)) },
                          ]}
                        />
                        <Text style={styles.barDateText}>{d.date.slice(8)}</Text>
                      </View>
                    )
                  })}
                </View>
              </ScrollView>
            )}
          </View>

          {/* Peak hours heatmap */}
          <Text style={styles.sectionTitle}>ساعات الذروة</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              {/* Hour labels row */}
              <View style={styles.heatmapRow}>
                <View style={styles.heatmapDayLabel} />
                {Array.from({ length: 24 }, (_, h) => (
                  <View key={h} style={styles.heatmapCell}>
                    <Text style={styles.heatmapHourLabel}>{h}</Text>
                  </View>
                ))}
              </View>
              {/* Day rows */}
              {DAYS_OF_WEEK_AR.map((dayLabel, dayIdx) => (
                <View key={dayIdx} style={styles.heatmapRow}>
                  <View style={styles.heatmapDayLabel}>
                    <Text style={styles.heatmapDayText}>{dayLabel}</Text>
                  </View>
                  {Array.from({ length: 24 }, (_, h) => {
                    const slot = analytics.peakHours.find(
                      (s) => s.dayOfWeek === dayIdx && s.hour === h,
                    )
                    const intensity = slot ? slot.avgOrders / maxPeakAvg : 0
                    return (
                      <View
                        key={h}
                        style={[
                          styles.heatmapCell,
                          { backgroundColor: intensityColor(intensity) },
                        ]}
                      />
                    )
                  })}
                </View>
              ))}
            </View>
          </ScrollView>

          {/* Top products */}
          <Text style={styles.sectionTitle}>أكثر المنتجات مبيعًا</Text>
          {analytics.topProducts.length === 0 ? (
            <Text style={styles.emptyText}>لا توجد بيانات منتجات</Text>
          ) : (
            analytics.topProducts.map((p, idx) => (
              <View key={p.productName} style={styles.productRow}>
                <View style={styles.productRankBadge}>
                  <Text style={styles.productRankText}>{idx + 1}</Text>
                </View>
                <View style={styles.productInfo}>
                  <Text style={styles.productName}>{p.productName}</Text>
                  <Text style={styles.productMeta}>
                    {p.orderCount} طلب · {p.revenueEgp.toFixed(0)} ج.م
                  </Text>
                </View>
              </View>
            ))
          )}
        </>
      )}
    </ScrollView>
  )
}

/** Map intensity (0–1) to heatmap cell color: transparent → amber */
function intensityColor(intensity: number): string {
  if (intensity <= 0) return 'transparent'
  const alpha = Math.round(intensity * 200)
  return `rgba(245, 158, 11, ${alpha / 255})`
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  pageTitle: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 22,
    color: colors.text ?? '#111',
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  periodRow: {
    flexDirection: 'row-reverse',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  periodChip: {
    borderRadius: 20,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  periodChipActive: { backgroundColor: colors.primary },
  periodChipText: {
    fontFamily: 'Tajawal-Medium',
    fontSize: 14,
    color: colors.primary,
  },
  periodChipTextActive: { color: '#FFFFFF' },
  centerContainer: {
    paddingVertical: spacing.xl * 2,
    alignItems: 'center',
  },
  loadingText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 14,
    color: colors.textSecondary ?? '#666',
    marginTop: spacing.sm,
  },
  errorText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 14,
    color: colors.error ?? '#C0392B',
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.primary,
    borderRadius: 8,
  },
  retryBtnText: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  summaryRow: { flexDirection: 'row-reverse', gap: spacing.sm, marginBottom: spacing.md },
  summaryCard: {
    flex: 1,
    backgroundColor: colors.surface ?? '#FFFFFF',
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.outline ?? '#DDD',
  },
  summaryValue: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 20,
    color: colors.primary,
    textAlign: 'center',
  },
  summaryLabel: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 12,
    color: colors.textSecondary ?? '#666',
    textAlign: 'center',
    marginTop: 2,
  },
  deltaText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 4,
  },
  deltaPositive: { color: '#2ECC71' },
  deltaNegative: { color: '#C0392B' },
  sectionTitle: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 16,
    color: colors.text ?? '#111',
    textAlign: 'right',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  barsContainer: { marginBottom: spacing.sm },
  barsInner: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  barWrapper: { alignItems: 'center', width: 28 },
  barValueText: { fontFamily: 'Tajawal-Regular', fontSize: 9, color: colors.textSecondary ?? '#666' },
  bar: { width: 20, backgroundColor: colors.primary, borderRadius: 3 },
  barDateText: { fontFamily: 'Tajawal-Regular', fontSize: 9, color: colors.textSecondary ?? '#666', marginTop: 2 },
  emptyText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 13,
    color: colors.textSecondary ?? '#666',
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
  heatmapRow: { flexDirection: 'row', alignItems: 'center' },
  heatmapDayLabel: { width: 44, alignItems: 'flex-end', paddingRight: 4 },
  heatmapDayText: { fontFamily: 'Tajawal-Regular', fontSize: 10, color: colors.textSecondary ?? '#666' },
  heatmapHourLabel: { fontFamily: 'Tajawal-Regular', fontSize: 9, color: colors.textSecondary ?? '#666' },
  heatmapCell: { width: 18, height: 18, borderRadius: 2, margin: 1 },
  productRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.outline ?? '#EEE',
    gap: spacing.sm,
  },
  productRankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  productRankText: { fontFamily: 'Tajawal-Bold', fontSize: 12, color: '#FFF' },
  productInfo: { flex: 1 },
  productName: { fontFamily: 'Tajawal-Medium', fontSize: 14, color: colors.text ?? '#111', textAlign: 'right' },
  productMeta: { fontFamily: 'Tajawal-Regular', fontSize: 12, color: colors.textSecondary ?? '#666', textAlign: 'right' },
})
