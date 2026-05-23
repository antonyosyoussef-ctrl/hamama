/**
 * New Orders Screen — Story 5.2: Two-Button Merchant Interface
 *                     Story 5.4: Offline Order Queue with Auto-Sync
 *                     Story 8.4: 7-Day Trial Expiry Alert & Subscription Gate
 *
 * Shows all pending orders for this merchant (AC2).
 * Tablet: master-detail layout when width ≥ 600 (AC4).
 * Pull-to-refresh via RefreshControl (AC2).
 * Offline banner + offline accept queuing (5.4 AC2, AC3).
 * Trial warning banner (8.4 AC1/AC2) and full-screen paywall (8.4 AC3-5).
 */
import React, { useState, useMemo } from 'react'
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  StyleSheet,
  SafeAreaView,
} from 'react-native'
import { lightColors as colors, spacing, useTablet } from '@hamama/ui'
import type { MerchantOrder } from '@hamama/shared-types'
import { useNewOrders } from '../../../lib/use-orders'
import { useOfflineSync } from '../../../lib/use-offline-sync'
import { useSubscriptionGate } from '../../../lib/use-subscription-gate'
import { getPendingOrderIds } from '../../../lib/offline-order-queue'
import { OrderCard } from '../../../components/OrderCard'
import { OfflineStateBanner } from '../../../components/OfflineStateBanner'
import { InventoryShortcut } from '../../../components/InventoryShortcut'
import { TrialWarningBanner } from '../../../components/TrialWarningBanner'
import { SubscriptionGate } from '../../../components/SubscriptionGate'
import { TouchableOpacity } from 'react-native'
import { useRouter } from 'expo-router'

export default function NewOrdersScreen() {
  const router = useRouter()
  const { orders, loading, refresh } = useNewOrders()
  const [refreshing, setRefreshing] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState<MerchantOrder | null>(null)
  const isTablet = useTablet()

  const { isOnline, syncState, pendingCount, refreshPendingCount } = useOfflineSync(refresh)
  const pendingOrderIds = useMemo(() => getPendingOrderIds(), [syncState])

  // Story 8.4 — subscription gate
  const {
    isExpired,
    gateReason,
    trialWarningState,
    daysRemaining,
    loading: gateLoading,
    refresh: refreshGate,
  } = useSubscriptionGate()

  const handleRefresh = async () => {
    setRefreshing(true)
    refresh()
    refreshPendingCount()
    refreshGate()
    setTimeout(() => setRefreshing(false), 800)
  }

  const handleActionSuccess = (orderId: string) => {
    if (selectedOrder?.orderId === orderId) setSelectedOrder(null)
    refresh()
    refreshPendingCount()
  }

  // AC3: full-screen paywall — no order content visible while gated
  if (isExpired && !gateLoading) {
    return (
      <SubscriptionGate
        gateReason={gateReason}
        onRefresh={refreshGate}
        refreshing={gateLoading}
      />
    )
  }

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyText}>مافيش أوردرات جديدة دلوقتي 🕊️</Text>
    </View>
  )

  const renderItem = ({ item }: { item: MerchantOrder }) => (
    <OrderCard
      order={item}
      mode="new"
      onActionSuccess={handleActionSuccess}
      onDetailPress={setSelectedOrder}
      isOffline={!isOnline}
      pendingSync={pendingOrderIds.has(item.orderId)}
    />
  )

  const list = (
    <FlatList
      data={orders}
      keyExtractor={(item) => item.orderId}
      renderItem={renderItem}
      ListHeaderComponent={
        <>
          {/* AC1/AC2: trial warning banner */}
          <TrialWarningBanner
            warningState={trialWarningState}
            daysRemaining={daysRemaining}
          />
          <InventoryShortcut />
          {/* Story 14-3: Live stream shortcut button */}
          <TouchableOpacity
            style={styles.liveStreamButton}
            onPress={() => router.push('/(home)/live-stream' as never)}
            accessibilityRole="button"
            accessibilityLabel="ابدأ بث مباشر من مطبخك"
          >
            <Text style={styles.liveStreamButtonText}>🔴 بث مباشر</Text>
          </TouchableOpacity>
          <OfflineStateBanner syncState={syncState} pendingCount={pendingCount} />
        </>
      }
      ListEmptyComponent={loading ? null : renderEmpty}
      contentContainerStyle={styles.listContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={colors.primary}
        />
      }
    />
  )

  if (isTablet) {
    return (
      <SafeAreaView style={styles.tabletContainer}>
        {/* Master: order list on left (40%) */}
        <View style={styles.tabletList}>{list}</View>
        {/* Detail: selected order on right (60%) */}
        <View style={styles.tabletDetail}>
          {selectedOrder ? (
            <View style={styles.tabletDetailInner}>
              <Text style={styles.detailTitle}>تفاصيل الأوردر</Text>
              {selectedOrder.items.map((item, i) => (
                <Text key={i} style={styles.detailItemText}>
                  {item.name} ×{item.quantity} — LE {item.price.toFixed(2)}
                </Text>
              ))}
              <Text style={styles.detailTotal}>
                الإجمالي: LE {selectedOrder.totalAmount.toFixed(2)}
              </Text>
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>اختار أوردر عشان تشوف التفاصيل</Text>
            </View>
          )}
        </View>
      </SafeAreaView>
    )
  }

  return <SafeAreaView style={styles.container}>{list}</SafeAreaView>
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: spacing.md,
    flexGrow: 1,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.xl,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  // Tablet styles
  tabletContainer: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.background,
  },
  tabletList: {
    width: '40%',
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  tabletDetail: {
    flex: 1,
  },
  tabletDetailInner: {
    padding: spacing.lg,
  },
  detailTitle: {
    fontSize: 20,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  detailItemText: {
    fontSize: 15,
    fontFamily: 'Tajawal_400Regular',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.xs,
  },
  detailTotal: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginTop: spacing.sm,
  },
  // Story 14-3: Live stream shortcut button
  liveStreamButton: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: '#dc2626',
    borderRadius: 10,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
  liveStreamButtonText: {
    color: '#fff',
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
  },
})
