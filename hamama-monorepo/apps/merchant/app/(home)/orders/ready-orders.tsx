/**
 * Ready Orders Screen — Story 5.2: Two-Button Merchant Interface
 *                        Story 5.4: Offline Order Queue with Auto-Sync
 *                        Story 8.4: 7-Day Trial Expiry Alert & Subscription Gate
 *
 * Shows all accepted orders for this merchant (AC3).
 * Tablet: master-detail layout when width ≥ 600 (AC4).
 * Pull-to-refresh via RefreshControl.
 * Offline banner shown when connectivity is lost (5.4 AC2).
 * Trial warning banner and full-screen paywall (8.4 AC1-5).
 */
import React, { useState } from 'react'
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
import { useReadyOrders } from '../../../lib/use-orders'
import { useOfflineSync } from '../../../lib/use-offline-sync'
import { useSubscriptionGate } from '../../../lib/use-subscription-gate'
import { OrderCard } from '../../../components/OrderCard'
import { OfflineStateBanner } from '../../../components/OfflineStateBanner'
import { InventoryShortcut } from '../../../components/InventoryShortcut'
import { TrialWarningBanner } from '../../../components/TrialWarningBanner'
import { SubscriptionGate } from '../../../components/SubscriptionGate'

export default function ReadyOrdersScreen() {
  const { orders, loading, refresh } = useReadyOrders()
  const [refreshing, setRefreshing] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState<MerchantOrder | null>(null)
  const isTablet = useTablet()

  const { syncState, pendingCount } = useOfflineSync(refresh)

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
    refreshGate()
    setTimeout(() => setRefreshing(false), 800)
  }

  const handleActionSuccess = (orderId: string) => {
    if (selectedOrder?.orderId === orderId) setSelectedOrder(null)
    refresh()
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
      <Text style={styles.emptyText}>مافيش أوردرات بتتجهز دلوقتي</Text>
    </View>
  )

  const renderItem = ({ item }: { item: MerchantOrder }) => (
    <OrderCard
      order={item}
      mode="ready"
      onActionSuccess={handleActionSuccess}
      onDetailPress={setSelectedOrder}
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
        <View style={styles.tabletList}>{list}</View>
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
})
