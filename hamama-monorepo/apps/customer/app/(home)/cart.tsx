/**
 * Cart Screen — Story 3.6 AC1–AC10
 *                Story 10.3 AC2: Persistent side cart panel on tablet
 *
 * Full multi-merchant cart management screen.
 * Items grouped by merchant, quantity controls, checkout validation,
 * empty state, sticky bottom bar with grand total.
 *
 * Tablet (width ≥ 600dp): Left panel shows cart items; right panel shows
 * persistent order summary + checkout button (AC2). Phone: unchanged.
 */
import React, { useState, useCallback } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  AccessibilityInfo,
} from 'react-native'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing, unavailableItemsAnnouncement, useTablet } from '@hamama/ui'
import { MultiShopCartSummary } from '../../components/MultiShopCartSummary'
import { EmptyStateScreen } from '../../components/EmptyStateScreen'
import { useCartStore } from '../../stores/cart.store'
import { useCartValidation } from '../../hooks/useCartValidation'

export default function CartScreen() {
  const router = useRouter()
  const isTablet = useTablet()

  const items = useCartStore((s) => s.items)
  const itemsTotal = useCartStore((s) => s.itemsTotal)
  const deliveryFee = useCartStore((s) => s.deliveryFee)
  const grandTotal = useCartStore((s) => s.grandTotal)

  const { validateAsync, isValidating, error, reset } = useCartValidation()
  const [unavailableProductIds, setUnavailableProductIds] = useState<string[]>([])

  const isEmpty = items.length === 0

  const handleCheckout = useCallback(async () => {
    setUnavailableProductIds([])
    reset()

    try {
      const result = await validateAsync()
      if (result.valid) {
        // Navigate to checkout (deferred to Story 4.1)
        router.push('/(home)/checkout' as never)
      } else {
        const ids = result.unavailableItems.map((i) => i.productId)
        setUnavailableProductIds(ids)
        AccessibilityInfo.announceForAccessibility(
          unavailableItemsAnnouncement(ids.length),
        )
      }
    } catch {
      // Network error — shown via error state
      AccessibilityInfo.announceForAccessibility('مفيش إنترنت — جرّب تاني')
    }
  }, [validateAsync, reset, router])

  const handleBrowse = useCallback(() => {
    router.push('/(home)/' as never)
  }, [router])

  // AC5: Empty cart state
  if (isEmpty) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>السلة</Text>
        <View style={styles.emptyContainer}>
          <EmptyStateScreen variant="no-shops" />
          <Text style={styles.emptyMessage}>السلة فاضية — ابدأ التسوق!</Text>
          <TouchableOpacity
            style={styles.browseButton}
            onPress={handleBrowse}
            accessibilityRole="button"
            accessibilityLabel="تصفح المنتجات"
          >
            <Text style={styles.browseButtonText}>تصفح المنتجات</Text>
          </TouchableOpacity>
        </View>
      </View>
    )
  }

  /** Checkout summary panel — shared between tablet side panel and phone bottom bar */
  const checkoutPanel = (
    <View
      style={isTablet ? styles.sidePanel : styles.bottomBar}
      accessibilityLiveRegion="polite"
    >
      {isTablet && (
        <Text style={styles.sidePanelTitle} accessibilityRole="header">ملخص الطلب</Text>
      )}

      {/* Delivery fee */}
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>التوصيل:</Text>
        <Text style={styles.summaryValue}>{deliveryFee.toFixed(2)} ج.م</Text>
      </View>

      {/* Grand total */}
      <View style={[styles.summaryRow, styles.grandTotalRow]}>
        <Text style={styles.grandTotalLabel}>الإجمالي:</Text>
        <Text style={styles.grandTotalAmount}>{grandTotal.toFixed(2)} ج.م</Text>
      </View>

      {/* Network error */}
      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>مفيش إنترنت — جرّب تاني</Text>
        </View>
      )}

      <TouchableOpacity
        style={[styles.checkoutButton, isValidating && styles.checkoutButtonDisabled]}
        onPress={handleCheckout}
        disabled={isValidating}
        accessibilityRole="button"
        accessibilityLabel={`إتمام الطلب — المجموع ${grandTotal.toFixed(2)} جنيه`}
      >
        {isValidating ? (
          <ActivityIndicator color="#FFFFFF" size="small" />
        ) : (
          <Text style={styles.checkoutButtonText}>إتمام الطلب</Text>
        )}
      </TouchableOpacity>
    </View>
  )

  // AC2: Tablet — persistent side panel layout
  if (isTablet) {
    return (
      <View style={styles.tabletContainer}>
        {/* Left panel: cart items list */}
        <ScrollView style={styles.tabletItemsPanel} contentContainerStyle={styles.tabletItemsContent}>
          <Text style={styles.title} accessibilityRole="header">السلة</Text>
          <MultiShopCartSummary unavailableProductIds={unavailableProductIds} />
        </ScrollView>

        {/* Right panel: persistent order summary + checkout */}
        {checkoutPanel}
      </View>
    )
  }

  // Phone layout: unchanged
  return (
    <View style={styles.container}>
      {/* Header */}
      <Text style={styles.title} accessibilityRole="header">السلة</Text>

      {/* AC1–AC3: Cart items grouped by merchant */}
      <View style={styles.cartContent}>
        <MultiShopCartSummary unavailableProductIds={unavailableProductIds} />

        {/* Delivery fee row */}
        <View style={styles.deliveryRow}>
          <Text style={styles.deliveryLabel}>التوصيل:</Text>
          <Text style={styles.deliveryAmount}>{deliveryFee.toFixed(2)} ج.م</Text>
        </View>
      </View>

      {/* AC9: Network error */}
      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>مفيش إنترنت — جرّب تاني</Text>
        </View>
      )}

      {/* AC7: Sticky bottom bar — phone only */}
      {checkoutPanel}
    </View>
  )
}

const styles = StyleSheet.create({
  // ─── Common ─────────────────────────────────────────────────────────────────
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  title: {
    fontSize: 24,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
  },
  cartContent: {
    flex: 1,
  },
  deliveryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  deliveryLabel: {
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    color: colors.textSecondary,
  },
  deliveryAmount: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
  },
  errorBanner: {
    backgroundColor: '#FFEBEE',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginHorizontal: spacing.lg,
    borderRadius: 8,
    marginBottom: spacing.sm,
  },
  errorText: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.error,
    textAlign: 'right',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  summaryLabel: {
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    color: colors.textSecondary,
  },
  summaryValue: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
  },
  grandTotalRow: {
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  grandTotalLabel: {
    fontSize: 16,
    fontFamily: 'Tajawal_500Medium',
    color: colors.text,
  },
  grandTotalAmount: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.primary,
  },
  checkoutButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkoutButtonDisabled: {
    opacity: 0.7,
  },
  checkoutButtonText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: '#FFFFFF',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  emptyMessage: {
    fontSize: 18,
    fontFamily: 'Tajawal_500Medium',
    color: colors.textSecondary,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
    textAlign: 'center',
  },
  browseButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  browseButtonText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: '#FFFFFF',
  },
  // ─── Phone bottom bar ────────────────────────────────────────────────────────
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  // ─── Tablet layout ───────────────────────────────────────────────────────────
  tabletContainer: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.background,
  },
  tabletItemsPanel: {
    flex: 1,
  },
  tabletItemsContent: {
    flexGrow: 1,
  },
  sidePanel: {
    width: 320,
    backgroundColor: colors.surface,
    borderLeftWidth: 1,
    borderLeftColor: '#E0E0E0',
    padding: spacing.lg,
    justifyContent: 'flex-start',
  },
  sidePanelTitle: {
    fontSize: 20,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.lg,
  },
  // shared key for grandTotalContainer (phone row wrapper)
  grandTotalContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
})
