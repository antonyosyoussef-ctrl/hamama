/**
 * OrderCard — Story 5.2: Two-Button Merchant Interface
 *                Story 5.4: Offline Order Queue with Auto-Sync
 *
 * Shared card component used in both New Orders and Ready Orders screens.
 *
 * mode="new"   — shows "قبول" accept button (primary color)
 * mode="ready" — shows "جاهز للاستلام" mark-ready button (success color)
 *
 * AC2, AC3, AC4 (tablet: minHeight 80dp for action button)
 * AC3 (5.4): when isOffline=true and mode="new", acceptance is queued locally.
 * pendingSync=true renders a distinct "في الانتظار" badge on the card.
 */
import React, { useState } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native'
import { lightColors as colors, spacing, useTablet } from '@hamama/ui'
import type { MerchantOrder } from '@hamama/shared-types'
import { acceptOrder, markOrderReady } from '../lib/orders-api'
import { enqueueAction } from '../lib/offline-order-queue'

interface OrderCardProps {
  order: MerchantOrder
  mode: 'new' | 'ready'
  onActionSuccess: (orderId: string) => void
  onDetailPress?: (order: MerchantOrder) => void
  /** True when the device has no internet connection */
  isOffline?: boolean
  /** True when this order already has a pending-sync action queued locally */
  pendingSync?: boolean
}

export function OrderCard({
  order,
  mode,
  onActionSuccess,
  onDetailPress,
  isOffline = false,
  pendingSync = false,
}: OrderCardProps) {
  const [loading, setLoading] = useState(false)
  const [actionError, setActionError] = useState(false)
  const isTablet = useTablet()

  const itemsSummary = order.items
    .map((item) => `${item.name} ×${item.quantity}`)
    .join('، ')

  const minutesAgo = Math.floor(
    (Date.now() - new Date(order.createdAt).getTime()) / 60_000,
  )
  const timeLabel =
    minutesAgo < 1
      ? 'الآن'
      : minutesAgo === 1
      ? 'منذ دقيقة'
      : `منذ ${minutesAgo} دقيقة`

  const handleAction = async () => {
    // AC3: when offline and accepting, queue locally — no Socket.IO or REST call
    if (isOffline && mode === 'new') {
      enqueueAction(order.orderId, 'accept')
      onActionSuccess(order.orderId)
      return
    }

    setLoading(true)
    setActionError(false)
    try {
      if (mode === 'new') {
        await acceptOrder(order.orderId)
      } else {
        await markOrderReady(order.orderId)
      }
      onActionSuccess(order.orderId)
    } catch {
      setActionError(true)
    } finally {
      setLoading(false)
    }
  }

  const actionLabel = mode === 'new' ? 'قبول' : 'جاهز للاستلام'
  const actionColor = mode === 'new' ? colors.primary : colors.success
  const buttonMinHeight = isTablet ? 80 : 52 // AC4: tablet ≥ 80dp

  return (
    <View style={[styles.card, pendingSync && styles.cardPending]}>
      {/* Pending-sync badge — AC3 visual distinction for low digital-literacy */}
      {pendingSync && (
        <View style={styles.pendingBadge}>
          <Text style={styles.pendingBadgeText}>في الانتظار</Text>
        </View>
      )}
      <Text style={styles.customerLine} numberOfLines={2}>
        {order.customerPhone} — {itemsSummary}
      </Text>

      {/* Time + total */}
      <View style={styles.metaRow}>
        <Text style={styles.metaText}>{timeLabel}</Text>
        <Text style={styles.metaText}>LE {order.totalAmount.toFixed(2)}</Text>
      </View>

      {/* Action buttons */}
      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.acceptButton, { backgroundColor: actionColor, minHeight: buttonMinHeight }]}
          onPress={handleAction}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.acceptButtonText}>{actionLabel}</Text>
          )}
        </TouchableOpacity>

        {mode === 'new' && (
          <TouchableOpacity
            style={styles.detailButton}
            onPress={() => onDetailPress?.(order)}
            accessibilityRole="button"
            accessibilityLabel="عرض التفاصيل"
          >
            <Text style={styles.detailButtonText}>عرض التفاصيل</Text>
          </TouchableOpacity>
        )}
      </View>
      {actionError && (
        <Text style={styles.errorText}>حصل خطأ — حاول تاني</Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardPending: {
    borderColor: '#B45309',
    borderWidth: 2,
    opacity: 0.85,
  },
  pendingBadge: {
    alignSelf: 'flex-end',
    backgroundColor: '#B45309',
    borderRadius: 4,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    marginBottom: spacing.xs,
  },
  pendingBadgeText: {
    fontSize: 11,
    fontFamily: 'Tajawal_500Medium',
    color: '#FFFFFF',
  },
  customerLine: {
    fontSize: 15,
    fontFamily: 'Tajawal_500Medium',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  metaText: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
  },
  actionsRow: {
    gap: spacing.sm,
  },
  acceptButton: {
    width: '100%',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
  },
  acceptButtonText: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  detailButton: {
    width: '100%',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs,
    minHeight: 40,
  },
  detailButtonText: {
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    color: colors.primary,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: colors.error ?? '#C0392B',
    textAlign: 'center',
    marginTop: spacing.xs,
  },
})
