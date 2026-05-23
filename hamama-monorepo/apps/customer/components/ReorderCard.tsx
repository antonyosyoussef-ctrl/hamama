/**
 * ReorderCard — Story 3.3 AC6, updated Story 3.7
 *
 * Displays a quick reorder card for returning customers.
 * Hidden when lastOrder is null (new customers with no delivered orders).
 */
import React from 'react'
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native'
import { lightColors as colors, spacing, SkeletonPlaceholder, reorderLabel } from '@hamama/ui'
import type { LastOrderSummary } from '@hamama/shared-types'

interface ReorderCardProps {
  lastOrder: LastOrderSummary | null | undefined
  loading?: boolean
  /** Story 3.7: shows spinner on CTA button during reorder API call */
  reordering?: boolean
  onReorder: () => void
}

export function ReorderCard({ lastOrder, loading, reordering, onReorder }: ReorderCardProps) {
  if (loading) {
    return (
      <View style={styles.card}>
        <SkeletonPlaceholder width="60%" height={20} style={{ marginBottom: spacing.sm }} />
        <SkeletonPlaceholder width="80%" height={16} style={{ marginBottom: spacing.sm }} />
        <SkeletonPlaceholder width="40%" height={44} />
      </View>
    )
  }

  if (!lastOrder) {
    return null
  }

  return (
    <View style={styles.card} accessibilityRole="summary">
      <Text style={styles.title}>إعادة الطلب</Text>
      <Text style={styles.details}>
        {lastOrder.itemCount} منتج — {lastOrder.totalAmount.toFixed(2)} ج.م
      </Text>
      <TouchableOpacity
        style={styles.button}
        onPress={onReorder}
        disabled={reordering}
        accessibilityRole="button"
        accessibilityLabel={reorderLabel(lastOrder.itemCount, lastOrder.totalAmount)}
      >
        {reordering ? (
          <ActivityIndicator size="small" color={colors.onPrimary} />
        ) : (
          <Text style={styles.buttonText}>اطلب تاني</Text>
        )}
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  details: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    alignSelf: 'flex-start',
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: colors.onPrimary,
  },
})
