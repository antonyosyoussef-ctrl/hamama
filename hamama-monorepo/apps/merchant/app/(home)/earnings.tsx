/**
 * MerchantEarningsScreen — Story 8.1: Merchant Earnings Dashboard
 *
 * Shows daily / weekly / monthly sales breakdown with:
 *   - Arabic segmented period tabs (اليوم / الأسبوع / الشهر)
 *   - Summary cards: completedOrders, grossSalesEGP, platformFeeEGP, netEarningsEGP
 *   - Paginated list of completed orders (20 per page)
 *   - Order detail modal (items, prices, delivery fee split, net earning)
 *   - Skeleton loading and Arabic empty state
 *   - Notification deep-link support (opens weekly tab via route param)
 *
 * AC1: Three Arabic period tabs shown on screen load.
 * AC2: Summary metrics displayed per selected period.
 * AC3: Net earnings visually prominent in Terracotta Gold (#C17D3C).
 * AC4: Completed orders list — customer name, item count, total, timestamp.
 * AC5: Order detail with item breakdown, delivery fee, net earning.
 * AC6: Navigates to weekly tab when opened via Story 8.3 notification deep link.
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
  FlatList,
  Modal,
  ScrollView,
  ActivityIndicator,
} from 'react-native'
import * as Sentry from '@sentry/react-native'
import { useLocalSearchParams } from 'expo-router'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { EmptyStateScreen } from '@hamama/ui'
import {
  getMerchantEarnings,
} from '@hamama/api-client'
import type {
  MerchantEarningsApiResponse,
  MerchantCompletedOrderRow,
  MerchantOrderDetailApiResponse,
  MerchantEarningsPeriodParam,
} from '@hamama/api-client'

// ─── Constants ───────────────────────────────────────────────────────────────

const API_BASE = process.env['EXPO_PUBLIC_API_URL'] ?? 'http://localhost:3000/api/v1'

const TERRACOTTA_GOLD = '#C17D3C'

const PERIODS: MerchantEarningsPeriodParam[] = ['today', 'week', 'month']

const PERIOD_LABELS: Record<MerchantEarningsPeriodParam, string> = {
  today: 'اليوم',
  week: 'الأسبوع',
  month: 'الشهر',
}

const PAGE_SIZE = 20

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDateAr(iso: string): string {
  try {
    return new Date(iso).toLocaleString('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

// ─── Skeleton ────────────────────────────────────────────────────────────────

function SkeletonBox({ width, height }: { width: number | string; height: number }) {
  return <View style={[styles.skeletonBox, { width: width as number, height }]} />
}

function SummarySkeleton() {
  return (
    <View style={styles.summaryCard} testID="summary-skeleton">
      <SkeletonBox width="40%" height={18} />
      <SkeletonBox width="55%" height={40} />
      <View style={styles.metaRow}>
        <SkeletonBox width={80} height={16} />
        <SkeletonBox width={80} height={16} />
        <SkeletonBox width={80} height={16} />
      </View>
    </View>
  )
}

function OrderRowSkeleton() {
  return (
    <View style={styles.orderRow}>
      <SkeletonBox width="50%" height={16} />
      <SkeletonBox width="25%" height={20} />
    </View>
  )
}

// ─── Main Screen ─────────────────────────────────────────────────────────────

export default function MerchantEarningsScreen() {
  // AC6: deep-link support — open weekly tab when notified
  const params = useLocalSearchParams<{ tab?: string }>()
  const initialPeriod: MerchantEarningsPeriodParam =
    params.tab === 'week' ? 'week' : 'today'

  const [period, setPeriod] = useState<MerchantEarningsPeriodParam>(initialPeriod)
  const [page, setPage] = useState(1)
  const [earnings, setEarnings] = useState<MerchantEarningsApiResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)

  // Order detail modal
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)
  const [orderDetail, setOrderDetail] = useState<MerchantOrderDetailApiResponse | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  // ── Fetch earnings ──────────────────────────────────────────────

  const fetchEarnings = useCallback(
    async (selectedPeriod: MerchantEarningsPeriodParam, selectedPage: number) => {
      try {
        const auth = getAuth()
        const idToken = await auth.currentUser?.getIdToken()
        if (!idToken) return
        const data = await getMerchantEarnings(idToken, selectedPeriod, selectedPage, PAGE_SIZE)
        setEarnings((prev) => {
          if (selectedPage === 1 || prev === null) return data
          // Append rows for subsequent pages
          return {
            ...data,
            orders: [...prev.orders, ...data.orders],
          }
        })
      } catch (err) {
        Sentry.captureException(err)
      } finally {
        setLoading(false)
        setLoadingMore(false)
      }
    },
    [],
  )

  useEffect(() => {
    setLoading(true)
    setPage(1)
    setEarnings(null)
    void fetchEarnings(period, 1)
  }, [period, fetchEarnings])

  // ── Fetch order detail ──────────────────────────────────────────

  const openOrderDetail = async (orderId: string) => {
    setSelectedOrderId(orderId)
    setDetailLoading(true)
    setOrderDetail(null)
    try {
      const auth = getAuth()
      const idToken = await auth.currentUser?.getIdToken()
      if (!idToken) return
      const response = await fetch(
        `${API_BASE}/merchant/earnings/${encodeURIComponent(orderId)}`,
        { headers: { Authorization: `Bearer ${idToken}` } },
      )
      const json = (await response.json()) as { data: MerchantOrderDetailApiResponse }
      setOrderDetail(json.data)
    } catch (err) {
      Sentry.captureException(err)
    } finally {
      setDetailLoading(false)
    }
  }

  const closeDetail = () => {
    setSelectedOrderId(null)
    setOrderDetail(null)
  }

  // ── Load more ───────────────────────────────────────────────────

  const handleLoadMore = () => {
    if (!earnings || loadingMore) return
    const { page: currentPage, pageSize, totalOrders } = earnings
    if (currentPage * pageSize >= totalOrders) return
    const nextPage = page + 1
    setPage(nextPage)
    setLoadingMore(true)
    void fetchEarnings(period, nextPage)
  }

  // ── Render helpers ──────────────────────────────────────────────

  const renderOrderRow = ({ item }: { item: MerchantCompletedOrderRow }) => (
    <TouchableOpacity
      style={styles.orderRow}
      onPress={() => { void openOrderDetail(item.orderId) }}
      accessibilityLabel={`طلب — ${item.orderTotalEGP.toFixed(2)} جنيه`}
      accessibilityRole="button"
      testID={`order-row-${item.orderId}`}
    >
      <View style={styles.orderRowLeft}>
        <Text style={styles.orderCustomer}>{item.customerFirstName}</Text>
        <Text style={styles.orderMeta}>
          {item.itemCount} منتج • {formatDateAr(item.deliveredAt)}
        </Text>
      </View>
      <Text style={styles.orderTotal}>{item.orderTotalEGP.toFixed(2)} ج</Text>
    </TouchableOpacity>
  )

  const renderFooter = () => {
    if (!loadingMore) return null
    return (
      <View style={styles.loadingMoreRow}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* ── Header ─────────────────────────────────────────────── */}
        <Text style={styles.title}>أرباحي</Text>

        {/* ── Period tabs (AC1) ───────────────────────────────────── */}
        <View style={styles.tabsRow} testID="period-tabs">
          {PERIODS.map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.tab, period === p && styles.tabActive]}
              onPress={() => setPeriod(p)}
              accessibilityLabel={PERIOD_LABELS[p]}
              accessibilityRole="tab"
              accessibilityState={{ selected: period === p }}
              testID={`tab-${p}`}
            >
              <Text style={[styles.tabText, period === p && styles.tabTextActive]}>
                {PERIOD_LABELS[p]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── Summary card (AC2, AC3) ──────────────────────────────── */}
        {loading ? (
          <SummarySkeleton />
        ) : (
          <View style={styles.summaryCard} testID="summary-card">
            {/* Net earnings — visually prominent (AC3) */}
            <Text style={styles.summaryLabel}>صافي الأرباح</Text>
            <Text style={styles.netEarnings} testID="net-earnings">
              {(earnings?.summary.netEarningsEGP ?? 0).toFixed(2)} جنيه
            </Text>

            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <Text style={styles.metaValue} testID="summary-orders">
                  {earnings?.summary.completedOrders ?? 0}
                </Text>
                <Text style={styles.metaLabel}>طلب مكتمل</Text>
              </View>

              <View style={styles.metaSep} />

              <View style={styles.metaItem}>
                <Text style={styles.metaValue} testID="summary-gross">
                  {(earnings?.summary.grossSalesEGP ?? 0).toFixed(2)} ج
                </Text>
                <Text style={styles.metaLabel}>إجمالي المبيعات</Text>
              </View>

              <View style={styles.metaSep} />

              <View style={styles.metaItem}>
                <Text style={styles.metaValue} testID="summary-platform-fee">
                  {(earnings?.summary.platformFeeEGP ?? 0).toFixed(2)} ج
                </Text>
                <Text style={styles.metaLabel}>عمولة حمامة</Text>
              </View>
            </View>
          </View>
        )}

        {/* ── Orders section header ───────────────────────────────── */}
        <Text style={styles.sectionTitle}>الطلبات المكتملة</Text>

        {/* ── Empty / skeleton / list ─────────────────────────────── */}
        {loading ? (
          <>
            <OrderRowSkeleton />
            <OrderRowSkeleton />
            <OrderRowSkeleton />
          </>
        ) : earnings?.orders.length === 0 ? (
          <EmptyStateScreen variant="merchant-no-earnings" testID="empty-state" />
        ) : (
          <FlatList
            data={earnings?.orders ?? []}
            renderItem={renderOrderRow}
            keyExtractor={(item) => item.orderId}
            scrollEnabled={false}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.2}
            ListFooterComponent={renderFooter}
            testID="orders-list"
          />
        )}
      </ScrollView>

      {/* ── Order detail modal (AC5) ─────────────────────────────── */}
      <Modal
        visible={selectedOrderId !== null}
        transparent
        animationType="slide"
        onRequestClose={closeDetail}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.sheet} testID="order-detail-sheet">
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>تفاصيل الطلب</Text>
              <TouchableOpacity
                onPress={closeDetail}
                accessibilityLabel="إغلاق"
                accessibilityRole="button"
                style={styles.closeButton}
                testID="close-detail"
              >
                <Text style={styles.closeButtonText}>✕</Text>
              </TouchableOpacity>
            </View>

            {detailLoading ? (
              <ActivityIndicator
                size="large"
                color={colors.primary}
                style={styles.detailLoader}
                testID="detail-loading"
              />
            ) : orderDetail ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                {/* Items breakdown */}
                {orderDetail.items.map((item, idx) => (
                  <View key={idx} style={styles.detailItemRow} testID={`detail-item-${idx}`}>
                    <Text style={styles.detailItemName}>
                      {item.productName} × {item.quantity}
                    </Text>
                    <Text style={styles.detailItemPrice}>
                      {item.lineTotalEGP.toFixed(2)} ج
                    </Text>
                  </View>
                ))}

                <View style={styles.divider} />

                <View style={styles.sheetRow}>
                  <Text style={styles.sheetLabel}>إجمالي الطلب</Text>
                  <Text style={styles.sheetValue} testID="detail-gross">
                    {orderDetail.grossOrderEGP.toFixed(2)} ج
                  </Text>
                </View>

                <View style={styles.sheetRow}>
                  <Text style={styles.sheetLabel}>رسوم التوصيل</Text>
                  <Text style={styles.sheetValue} testID="detail-delivery-fee">
                    {orderDetail.deliveryFeeEGP.toFixed(2)} ج
                  </Text>
                </View>

                <View style={styles.sheetRow}>
                  <Text style={styles.sheetLabel}>عمولة حمامة (10%)</Text>
                  <Text style={[styles.sheetValue, styles.feeValue]} testID="detail-platform-fee">
                    -{orderDetail.platformFeeEGP.toFixed(2)} ج
                  </Text>
                </View>

                <View style={styles.divider} />

                <View style={styles.sheetRow}>
                  <Text style={[styles.sheetLabel, styles.netLabel]}>صافي ربحك</Text>
                  <Text style={[styles.sheetValue, styles.netValue]} testID="detail-net-earning">
                    {orderDetail.netEarningEGP.toFixed(2)} ج
                  </Text>
                </View>

                <Text style={styles.detailDate} testID="detail-date">
                  {formatDateAr(orderDetail.deliveredAt)}
                </Text>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.md,
    textAlign: 'right',
  },
  // ── Period tabs ───────────────────────────────────────────────
  tabsRow: {
    flexDirection: 'row',
    marginBottom: spacing.md,
    borderRadius: 8,
    backgroundColor: colors.surface,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderRadius: 6,
    minHeight: 48,
    justifyContent: 'center',
  },
  tabActive: {
    backgroundColor: colors.primary,
  },
  tabText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  tabTextActive: {
    color: colors.onPrimary ?? '#ffffff',
    fontWeight: '700',
  },
  // ── Summary card ──────────────────────────────────────────────
  summaryCard: {
    backgroundColor: colors.card ?? colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  summaryLabel: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.xs,
  },
  netEarnings: {
    fontSize: 34,
    fontWeight: '800',
    color: TERRACOTTA_GOLD,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metaItem: {
    flex: 1,
    alignItems: 'center',
  },
  metaValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  metaLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  metaSep: {
    width: 1,
    height: 32,
    backgroundColor: colors.border,
  },
  // ── Orders list ───────────────────────────────────────────────
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'right',
    marginVertical: spacing.sm,
  },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    minHeight: 56,
    gap: spacing.sm,
  },
  orderRowLeft: {
    flex: 1,
    alignItems: 'flex-end',
  },
  orderCustomer: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'right',
  },
  orderMeta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    textAlign: 'right',
  },
  orderTotal: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    minWidth: 70,
    textAlign: 'left',
  },
  loadingMoreRow: {
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  // ── Skeleton ──────────────────────────────────────────────────
  skeletonBox: {
    backgroundColor: colors.border,
    borderRadius: 6,
    marginVertical: spacing.xs,
  },
  // ── Order detail modal ────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: spacing.md,
    maxHeight: '80%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonText: {
    fontSize: 18,
    color: colors.textSecondary,
  },
  detailLoader: {
    marginVertical: spacing.xl,
  },
  detailItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  detailItemName: {
    fontSize: 14,
    color: colors.text,
    flex: 1,
    textAlign: 'right',
  },
  detailItemPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginLeft: spacing.sm,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  sheetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  sheetLabel: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  sheetValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  feeValue: {
    color: colors.error,
  },
  netLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  netValue: {
    fontSize: 18,
    fontWeight: '800',
    color: TERRACOTTA_GOLD,
  },
  detailDate: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.md,
  },
})
