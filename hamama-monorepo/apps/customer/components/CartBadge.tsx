/**
 * CartBadge — Story 3.3 AC9
 *
 * Floating action button showing cart item count and merchant count.
 * Hidden when cart is empty.
 *
 * Position: bottom-right, above safe area.
 * Tapping navigates to /(home)/cart.
 */
import React from 'react'
import { TouchableOpacity, Text, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'
import { useCartStore } from '../stores/cart.store'

export function CartBadge() {
  const router = useRouter()
  const totalItems = useCartStore((s) => s.totalItems)
  const merchantCount = useCartStore((s) => s.merchantCount)

  if (totalItems === 0) {
    return null
  }

  return (
    <TouchableOpacity
      style={styles.fab}
      onPress={() => router.push('/(home)/cart' as never)}
      accessibilityRole="button"
      accessibilityLabel={`السلة: ${totalItems} منتج من ${merchantCount} محل`}
    >
      <Text style={styles.text}>
        🛒 {totalItems} | {merchantCount} محلات
      </Text>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    bottom: spacing.xl,
    right: spacing.lg,
    backgroundColor: colors.primary,
    borderRadius: 24,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: colors.onPrimary,
  },
})
