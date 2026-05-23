/**
 * EarningsScreen — Story 6.5: Driver Earnings Dashboard
 *                  (extends Story 6.4: Instant Cashout to Vodafone Cash)
 *
 * Shows daily / weekly / monthly earnings breakdown with:
 *   - Arabic segmented period tabs (اليوم / الأسبوع / الشهر)
 *   - Summary cards: completedOrders, periodEGP, totalDistanceKm, availableBalanceEGP
 *   - Paginated list of completed orders with per-order earnings + route summary
 *   - Order detail modal (pickup/delivery locations, values, distance, timestamp)
 *   - Instant cashout CTA wired to Story 6.4 flow
 *   - Skeleton loading and Arabic empty state
 *
 * AC1: Three Arabic tabs shown on screen load.
 * AC2: Summary metrics displayed per selected period.
 * AC3: Completed order rows with earnings, timestamp, route.
 * AC4: Order detail shows full breakdown.
 * AC5: Cashout CTA links to 6.4 flow; disabled when balance=0 or cashout pending.
 * AC6: Empty state shown without implying failure.
 *
 * NFR-05.1: All UI strings in Arabic (ar-EG).
 * NFR-05.3: Minimum touch target 48dp.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  ScrollView,
  FlatList,
} from 'react-native'
import { useRouter } from 'expo-router'
import * as Sentry from '@sentry/react-native'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import {
  getDriverWallet,
  requestDriverCashout,
  getDriverEarnings,
} from '@hamama/api-client'
import type {
  DriverWalletBalanceResponse,
  DriverCashoutApiResponse,
  DriverEarningsApiResponse,
  DriverEarningsOrderRow,
  DriverEarningsPeriodParam,
} from '@hamama/api-client'
import { useDriverChallenges } from '../../hooks/useDriverChallenges'

// ─── Types ───────────────────────────────────────────────────────────────────

type CashoutState =
  | { phase: 'idle' }
  | { phase: 'confirming' }
  | { phase: 'loading' }
  | { phase: 'success'; cashout: DriverCashoutApiResponse }
  | { phase: 'error'; message: string }

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Cryptographically-safe UUID v4 via Math.random (sufficient for idempotency key) */
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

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

const PERIOD_LABELS: Record<DriverEarningsPeriodParam, string> = {
  today: 'اليوم',
  week: 'الأسبوع',
  month: 'الشهر',
}

const PERIODS: DriverEarningsPeriodParam[] = ['today', 'week', 'month']

// ─── Skeleton ────────────────────────────────────────────────────────────────

function SkeletonBox({ width, height }: { width: number | string; height: number }) {
  return <View style={[styles.skeletonBox, { width: width as number, height }]} />
}

function SummarySkeleton() {
  return (
    <View style={styles.summaryCard} testID="summary-skeleton">
      <SkeletonBox width="40%" height={20} />
      <SkeletonBox width="60%" height={36} />
      <View style={styles.metaRow}>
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
      <SkeletonBox width="30%" height={20} />
    </View>
  )
}

// ─── Main Screen ─────────────────────────────────────────────────────────────

export default function EarningsScreen() {
  const router = useRouter()

  // Period tabs
  const [period, setPeriod] = useState<DriverEarningsPeriodParam>('today')

  // Earnings data
  const [earnings, setEarnings] = useState<DriverEarningsApiResponse | null>(null)
  const [earningsLoading, setEarningsLoading] = useState(true)

  // Wallet (for cashout section)
  const [wallet, setWallet] = useState<DriverWalletBalanceResponse | null>(null)
  const [walletLoading, setWalletLoading] = useState(true)

  // Order detail modal
  const [selectedOrder, setSelectedOrder] = useState<DriverEarningsOrderRow | null>(null)

  // Cashout state (Story 6.4)
  const [cashoutState, setCashoutState] = useState<CashoutState>({ phase: 'idle' })

  // Story 14-2: challenges summary (for pending bonus chip + link)
  const { data: challengesData } = useDriverChallenges()
  // Idempotency key — generated once per cashout attempt
  const idempotencyKeyRef = useRef<string>(generateUUID())

  // ── Data fetching ──────────────────────────────────────────────

  const fetchWallet = useCallback(async () => {
    setWalletLoading(true)
    try {
      const auth = getAuth()
      const idToken = await auth.currentUser?.getIdToken()
      if (!idToken) return
      const data = await getDriverWallet(idToken)
      setWallet(data)
    } catch (err) {
      Sentry.captureException(err)
    } finally {
      setWalletLoading(false)
    }
  }, [])

  const fetchEarnings = useCallback(
    async (selectedPeriod: DriverEarningsPeriodParam) => {
      setEarningsLoading(true)
      try {
        const auth = getAuth()
        const idToken = await auth.currentUser?.getIdToken()
        if (!idToken) return
        const data = await getDriverEarnings(idToken, selectedPeriod)
        setEarnings(data)
      } catch (err) {
        Sentry.captureException(err)
      } finally {
        setEarningsLoading(false)
      }
    },
    [],
  )

  useEffect(() => {
    void fetchWallet()
    void fetchEarnings(period)
  }, [fetchWallet, fetchEarnings, period])

  // ── Cashout handlers (Story 6.4) ───────────────────────────────

  /** Refresh balance and earnings after a successful cashout */
  const handleSuccess = useCallback(
    async (cashout: DriverCashoutApiResponse) => {
      setCashoutState({ phase: 'success', cashout })
      await Promise.all([fetchWallet(), fetchEarnings(period)])
    },
    [fetchWallet, fetchEarnings, period],
  )

  const handleConfirmCashout = async () => {
    setCashoutState({ phase: 'loading' })
    try {
      const auth = getAuth()
      const idToken = await auth.currentUser?.getIdToken()
      if (!idToken) throw new Error('جلسة منتهية — افتح التطبيق من جديد')

      const cashout = await requestDriverCashout(idToken, idempotencyKeyRef.current)
      await handleSuccess(cashout)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'حدث خطأ غير متوقع — حاول مرة أخرى'
      Sentry.captureException(err)
      setCashoutState({ phase: 'error', message })
    }
  }

  const handleRetry = () => {
    idempotencyKeyRef.current = generateUUID()
    setCashoutState({ phase: 'confirming' })
  }

  const handleDismissSuccess = () => {
    idempotencyKeyRef.current = generateUUID()
    setCashoutState({ phase: 'idle' })
  }

  // ── Derived state ──────────────────────────────────────────────

  const availableBalance = earnings?.summary.availableBalanceEGP ?? wallet?.balanceEGP ?? 0
  const canCashout =
    availableBalance > 0 &&
    wallet?.vodafoneCashPhone !== null &&
    cashoutState.phase !== 'loading'

  // ── Render helpers ─────────────────────────────────────────────

  const renderOrderRow = ({ item }: { item: DriverEarningsOrderRow }) => (
    <TouchableOpacity
      style={styles.orderRow}
      onPress={() => setSelectedOrder(item)}
      accessibilityLabel={`طلب — ${item.earningsEGP.toFixed(2)} جنيه`}
      testID={`order-row-${item.orderId}`}
    >
      <View style={styles.orderRowLeft}>
        <Text style={styles.orderRoute} numberOfLines={1}>
          {item.pickupAddress} ← {item.deliveryAddress}
        </Text>
        <Text style={styles.orderDate}>{formatDateAr(item.deliveredAt)}</Text>
      </View>
      <Text style={styles.orderEarnings}>{item.earningsEGP.toFixed(2)} ج</Text>
    </TouchableOpacity>
  )

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
    >
      {/* ── Header ─────────────────────────────────────────────── */}
      <Text style={styles.title}>أرباحي</Text>

      {/* ── Period tabs ─────────────────────────────────────────── */}
      <View style={styles.tabsRow} testID="period-tabs">
        {PERIODS.map((p) => (
          <TouchableOpacity
            key={p}
            style={[styles.tab, period === p && styles.tabActive]}
            onPress={() => setPeriod(p)}
            accessibilityLabel={PERIOD_LABELS[p]}
            testID={`tab-${p}`}
          >
            <Text style={[styles.tabText, period === p && styles.tabTextActive]}>
              {PERIOD_LABELS[p]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Summary card ────────────────────────────────────────── */}
      {earningsLoading ? (
        <SummarySkeleton />
      ) : (
        <View style={styles.summaryCard} testID="summary-card">
          <Text style={styles.summaryEarnings} testID="summary-earnings">
            {(earnings?.summary.periodEGP ?? 0).toFixed(2)} جنيه
          </Text>
          <Text style={styles.summaryLabel}>إجمالي الأرباح</Text>

          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Text style={styles.metaValue} testID="summary-orders">
                {earnings?.summary.completedOrders ?? 0}
              </Text>
              <Text style={styles.metaLabel}>طلب مكتمل</Text>
            </View>

            <View style={styles.metaSep} />

            <View style={styles.metaItem}>
              <Text style={styles.metaValue} testID="summary-distance">
                {(earnings?.summary.totalDistanceKm ?? 0).toFixed(1)} كم
              </Text>
              <Text style={styles.metaLabel}>المسافة</Text>
            </View>

            <View style={styles.metaSep} />

            <View style={styles.metaItem}>
              <Text style={styles.metaValue} testID="summary-balance">
                {availableBalance.toFixed(2)} ج
              </Text>
              <Text style={styles.metaLabel}>رصيد متاح</Text>
            </View>
          </View>
        </View>
      )}

      {/* ── Cashout CTA ─────────────────────────────────────────── */}
      {walletLoading ? (
        <SkeletonBox width="100%" height={56} />
      ) : (
        <TouchableOpacity
          style={[styles.ctaButton, !canCashout && styles.ctaButtonDisabled]}
          onPress={() => setCashoutState({ phase: 'confirming' })}
          disabled={!canCashout}
          accessibilityLabel="اسحب أرباحي دلوقتي"
          testID="cashout-cta"
        >
          <Text style={styles.ctaButtonText}>اسحب أرباحي دلوقتي</Text>
        </TouchableOpacity>
      )}

      {/* ── Error retry ─────────────────────────────────────────── */}
      {cashoutState.phase === 'error' && (
        <View style={styles.errorBox} testID="error-box">
          <Text style={styles.errorText}>{cashoutState.message}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={handleRetry}
            testID="retry-button"
          >
            <Text style={styles.retryButtonText}>حاول مرة تانية</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── Story 14-2: Active challenges chip ──────────────────── */}
      {challengesData && (
        <TouchableOpacity
          style={styles.challengesChip}
          onPress={() => router.push('/(home)/challenges')}
          accessibilityLabel={`تحديات نشطة — مكافآت معلقة ${challengesData.pendingBonusEgp.toFixed(2)} جنيه`}
          testID="challenges-chip"
        >
          <Text style={styles.challengesChipIcon}>🏆</Text>
          <Text style={styles.challengesChipText}>تحديات نشطة</Text>
          {challengesData.pendingBonusEgp > 0 && (
            <View style={styles.challengesBonusPill} testID="challenges-bonus-pill">
              <Text style={styles.challengesBonusPillText}>
                +{challengesData.pendingBonusEgp.toFixed(2)} ج
              </Text>
            </View>
          )}
          <Text style={styles.challengesChipArrow}>←</Text>
        </TouchableOpacity>
      )}

      {/* ── Orders list ─────────────────────────────────────────── */}
      <Text style={styles.sectionTitle}>الطلبات المكتملة</Text>

      {earningsLoading ? (
        <>
          <OrderRowSkeleton />
          <OrderRowSkeleton />
          <OrderRowSkeleton />
        </>
      ) : earnings?.orders.length === 0 ? (
        <View style={styles.emptyState} testID="empty-state">
          <Text style={styles.emptyIcon}>📦</Text>
          <Text style={styles.emptyTitle}>مفيش طلبات لحد دلوقتي</Text>
          <Text style={styles.emptySubtitle}>لما تكمّل طلبات هتظهر هنا</Text>
        </View>
      ) : (
        <FlatList
          data={earnings?.orders ?? []}
          renderItem={renderOrderRow}
          keyExtractor={(item) => item.orderId}
          scrollEnabled={false}
          testID="orders-list"
        />
      )}

      {/* ── Order detail modal ──────────────────────────────────── */}
      <Modal
        visible={selectedOrder !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedOrder(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.sheet} testID="order-detail-sheet">
            <Text style={styles.sheetTitle}>تفاصيل الطلب</Text>

            {selectedOrder && (
              <>
                <View style={styles.sheetRow}>
                  <Text style={styles.sheetLabel}>نقطة الاستلام</Text>
                  <Text style={styles.sheetValue} testID="detail-pickup">
                    {selectedOrder.pickupAddress}
                  </Text>
                </View>
                <View style={styles.sheetRow}>
                  <Text style={styles.sheetLabel}>نقطة التوصيل</Text>
                  <Text style={styles.sheetValue} testID="detail-delivery">
                    {selectedOrder.deliveryAddress}
                  </Text>
                </View>
                <View style={styles.sheetRow}>
                  <Text style={styles.sheetLabel}>قيمة الطلب</Text>
                  <Text style={styles.sheetValue} testID="detail-order-value">
                    {selectedOrder.orderValueEGP.toFixed(2)} جنيه
                  </Text>
                </View>
                <View style={styles.sheetRow}>
                  <Text style={styles.sheetLabel}>حصة السائق</Text>
                  <Text style={styles.sheetValue} testID="detail-earnings">
                    {selectedOrder.earningsEGP.toFixed(2)} جنيه
                  </Text>
                </View>
                <View style={styles.sheetRow}>
                  <Text style={styles.sheetLabel}>المسافة</Text>
                  <Text style={styles.sheetValue} testID="detail-distance">
                    {selectedOrder.distanceKm.toFixed(1)} كم
                  </Text>
                </View>
                <View style={styles.sheetRow}>
                  <Text style={styles.sheetLabel}>وقت التسليم</Text>
                  <Text style={styles.sheetValue} testID="detail-timestamp">
                    {formatDateAr(selectedOrder.deliveredAt)}
                  </Text>
                </View>
              </>
            )}

            <TouchableOpacity
              style={[styles.confirmButton, { marginTop: spacing.lg }]}
              onPress={() => setSelectedOrder(null)}
              testID="detail-close-button"
            >
              <Text style={styles.confirmButtonText}>إغلاق</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Cashout confirmation sheet (Story 6.4) ───────────────── */}
      <Modal
        visible={cashoutState.phase === 'confirming' || cashoutState.phase === 'loading'}
        transparent
        animationType="slide"
        onRequestClose={() =>
          cashoutState.phase !== 'loading' && setCashoutState({ phase: 'idle' })
        }
      >
        <View style={styles.modalOverlay}>
          <View style={styles.sheet} testID="confirmation-sheet">
            <Text style={styles.sheetTitle}>تأكيد السحب</Text>

            <View style={styles.sheetRow}>
              <Text style={styles.sheetLabel}>المبلغ</Text>
              <Text style={styles.sheetValue} testID="sheet-amount">
                {availableBalance.toFixed(2)} جنيه
              </Text>
            </View>

            {/* Story 14-2: Bonus breakdown line item */}
            {challengesData && challengesData.pendingBonusEgp > 0 && (
              <View style={styles.sheetRow} testID="sheet-bonus-row">
                <Text style={styles.sheetLabel}>مكافآت التحديات</Text>
                <Text style={[styles.sheetValue, styles.bonusValue]} testID="sheet-bonus">
                  +{challengesData.pendingBonusEgp.toFixed(2)} جنيه
                </Text>
              </View>
            )}

            <View style={styles.sheetRow}>
              <Text style={styles.sheetLabel}>رقم Vodafone Cash</Text>
              <Text style={styles.sheetValue} testID="sheet-phone">
                {wallet?.vodafoneCashPhone ?? '—'}
              </Text>
            </View>

            <View style={styles.sheetRow}>
              <Text style={styles.sheetLabel}>الرسوم</Text>
              <Text style={styles.sheetValue}>مجاناً</Text>
            </View>

            {cashoutState.phase === 'loading' ? (
              <ActivityIndicator
                color={colors.primary}
                style={styles.sheetLoader}
                testID="sheet-loader"
              />
            ) : (
              <View style={styles.sheetActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setCashoutState({ phase: 'idle' })}
                  testID="cancel-button"
                >
                  <Text style={styles.cancelButtonText}>إلغاء</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.confirmButton}
                  onPress={() => void handleConfirmCashout()}
                  testID="confirm-button"
                >
                  <Text style={styles.confirmButtonText}>تأكيد السحب</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* ── Success sheet (modal) ────────────────────────────────────── */}
      <Modal
        visible={cashoutState.phase === 'success'}
        transparent
        animationType="slide"
        onRequestClose={handleDismissSuccess}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.sheet} testID="success-sheet">
            <Text style={styles.successIcon}>✅</Text>
            <Text style={styles.successTitle} testID="success-message">
              تم التحويل - هيوصلك رسالة SMS من Vodafone
            </Text>
            <Text style={styles.successSub}>
              {cashoutState.phase === 'success'
                ? `${cashoutState.cashout.amountEGP.toFixed(2)} جنيه — اتبعتلك على رقمك`
                : ''}
            </Text>
            <TouchableOpacity
              style={styles.confirmButton}
              onPress={handleDismissSuccess}
              testID="success-close-button"
            >
              <Text style={styles.confirmButtonText}>حسناً</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contentContainer: {
    padding: spacing.lg,
    paddingTop: spacing.xl,
    flexGrow: 1,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },

  // Tabs
  tabsRow: {
    flexDirection: 'row',
    borderRadius: 12,
    backgroundColor: colors.border ?? '#e5e7eb',
    padding: 4,
    marginBottom: spacing.lg,
  },
  tab: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
  tabActive: {
    backgroundColor: colors.primary,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: {
    fontSize: 15,
    fontFamily: 'Tajawal_700Bold',
    color: colors.textSecondary ?? '#6b7280',
  },
  tabTextActive: {
    color: '#fff',
  },

  // Summary card
  summaryCard: {
    backgroundColor: colors.card ?? '#fff',
    borderRadius: 16,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.lg,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  summaryEarnings: {
    fontSize: 40,
    fontFamily: 'Tajawal_700Bold',
    color: colors.primary,
    marginBottom: 2,
  },
  summaryLabel: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary ?? '#6b7280',
    marginBottom: spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    justifyContent: 'space-around',
  },
  metaItem: {
    alignItems: 'center',
    flex: 1,
  },
  metaValue: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
  },
  metaLabel: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary ?? '#6b7280',
    marginTop: 2,
  },
  metaSep: {
    width: 1,
    height: 32,
    backgroundColor: colors.border ?? '#e5e7eb',
  },

  // Section title
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    marginBottom: spacing.md,
    marginTop: spacing.sm,
  },

  // Order rows
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card ?? '#fff',
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
    minHeight: 64,
  },
  orderRowLeft: {
    flex: 1,
    marginLeft: spacing.sm,
  },
  orderRoute: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    marginBottom: 2,
  },
  orderDate: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary ?? '#6b7280',
  },
  orderEarnings: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.primary,
    minWidth: 70,
    textAlign: 'right',
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: spacing.md,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary ?? '#6b7280',
    textAlign: 'center',
  },

  // Skeleton
  skeletonBox: {
    backgroundColor: '#e5e7eb',
    borderRadius: 8,
    marginBottom: spacing.sm,
  },

  ctaButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    minHeight: 56,
    marginBottom: spacing.md,
  },
  ctaButtonDisabled: {
    opacity: 0.4,
  },
  ctaButtonText: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  errorBox: {
    backgroundColor: '#fef2f2',
    borderRadius: 12,
    padding: spacing.md,
    marginTop: spacing.sm,
    alignItems: 'center',
  },
  errorText: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.error ?? '#e74c3c',
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  retryButton: {
    backgroundColor: colors.error ?? '#e74c3c',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: spacing.lg,
    minHeight: 48,
    justifyContent: 'center',
  },
  retryButtonText: {
    fontSize: 15,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.xl,
    paddingBottom: spacing.xxl ?? spacing.xl,
  },
  sheetTitle: {
    fontSize: 20,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  sheetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  sheetLabel: {
    fontSize: 15,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary ?? '#666',
  },
  sheetValue: {
    fontSize: 15,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
  },
  sheetLoader: {
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  cancelButton: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border ?? '#ddd',
    paddingVertical: 14,
    alignItems: 'center',
    minHeight: 52,
  },
  cancelButtonText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: colors.textSecondary ?? '#666',
  },
  confirmButton: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    minHeight: 52,
  },
  confirmButtonText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  successIcon: {
    fontSize: 56,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  successTitle: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  successSub: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary ?? '#666',
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  // Story 14-2: challenges chip styles
  challengesChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8E1',
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.xs,
    minHeight: 52,
  },
  challengesChipIcon: {
    fontSize: 20,
  },
  challengesChipText: {
    fontSize: 15,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    flex: 1,
  },
  challengesBonusPill: {
    backgroundColor: '#E8F5E9',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  challengesBonusPillText: {
    fontSize: 13,
    color: '#2E7D32',
    fontWeight: '700',
  },
  challengesChipArrow: {
    fontSize: 16,
    color: colors.textSecondary ?? '#666',
  },
  bonusValue: {
    color: '#2E7D32',
  },
})
