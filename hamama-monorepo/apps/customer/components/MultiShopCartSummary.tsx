/**
 * MultiShopCartSummary — Story 3.6 AC1/AC2/AC3/AC7/AC10
 *
 * Renders cart items grouped by merchant with:
 * - Merchant section headers (photo + name)
 * - Item rows with quantity controls (+/-)
 * - Per-merchant subtotals
 * - Unavailable item highlighting
 * - RTL layout with Tajawal font throughout
 */
import React, { useMemo } from 'react'
import {
  View,
  Text,
  SectionList,
  TouchableOpacity,
  Image,
  StyleSheet,
  useWindowDimensions,
} from 'react-native'
import { lightColors as colors, spacing, qtyDecreaseLabel, qtyIncreaseLabel, cartRemoveLabel } from '@hamama/ui'
import { useCartStore, type CartItem } from '../stores/cart.store'

interface MultiShopCartSummaryProps {
  unavailableProductIds?: string[]
}

interface MerchantSection {
  merchantId: string
  merchantName: string
  merchantPhotoUrl?: string | null
  /** Story 12.7: dark-store section label */
  darkStoreNameAr?: string
  subtotal: number
  data: CartItem[]
}

export function MultiShopCartSummary({
  unavailableProductIds = [],
}: MultiShopCartSummaryProps) {
  const items = useCartStore((s) => s.items)
  const subtotalByMerchant = useCartStore((s) => s.subtotalByMerchant)
  const updateQuantity = useCartStore((s) => s.updateQuantity)
  const removeItem = useCartStore((s) => s.removeItem)
  const { width } = useWindowDimensions()
  const isTablet = width >= 600

  const sections: MerchantSection[] = useMemo(() => {
    const grouped = new Map<string, CartItem[]>()
    const merchantNames = new Map<string, string>()
    const darkStoreNames = new Map<string, string | undefined>()

    for (const item of items) {
      const existing = grouped.get(item.merchantId) ?? []
      existing.push(item)
      grouped.set(item.merchantId, existing)
      merchantNames.set(item.merchantId, item.merchantName)
      if (item.darkStoreNameAr) darkStoreNames.set(item.merchantId, item.darkStoreNameAr)
    }

    return Array.from(grouped.entries()).map(([merchantId, data]) => ({
      merchantId,
      merchantName: merchantNames.get(merchantId) ?? '',
      darkStoreNameAr: darkStoreNames.get(merchantId),
      subtotal: subtotalByMerchant[merchantId] ?? 0,
      data,
    }))
  }, [items, subtotalByMerchant])

  function renderSectionHeader({ section }: { section: MerchantSection }) {
    return (
      <View
        style={[styles.sectionHeader, isTablet && styles.sectionHeaderTablet]}
        accessibilityRole="header"
      >
        <View style={styles.merchantPhoto}>
          {section.merchantPhotoUrl ? (
            <Image
              source={{ uri: section.merchantPhotoUrl }}
              style={styles.merchantImage}
            />
          ) : (
            <View style={styles.merchantImagePlaceholder}>
              <Text style={styles.merchantInitial}>
                {section.merchantName.charAt(0)}
              </Text>
            </View>
          )}
        </View>
        <Text style={styles.merchantName}>
          {/* Story 12.7: FR-03.5 show dark-store name in cart section */}
          {section.darkStoreNameAr ?? section.merchantName}
        </Text>
      </View>
    )
  }

  function renderItem({ item }: { item: CartItem }) {
    const isUnavailable = unavailableProductIds.includes(item.productId)
    const lineTotal = item.quantity * item.unitPrice

    return (
      <View style={[styles.itemRow, isUnavailable && styles.itemRowUnavailable]}>
        <View style={styles.itemInfo}>
          <Text style={styles.itemName}>{item.productName}</Text>
          {isUnavailable && (
            <Text style={styles.unavailableText}>
              هذا المنتج مش متاح دلوقتي
            </Text>
          )}
        </View>

        <View style={styles.quantityControls}>
          <TouchableOpacity
            style={styles.qtyButton}
            onPress={() => updateQuantity(item.productId, -1)}
            accessibilityLabel={qtyDecreaseLabel(item.productName)}
            accessibilityRole="button"
          >
            <Text style={styles.qtyButtonText}>−</Text>
          </TouchableOpacity>

          <Text style={styles.qtyText}>{item.quantity}</Text>

          <TouchableOpacity
            style={styles.qtyButton}
            onPress={() => updateQuantity(item.productId, +1)}
            accessibilityLabel={qtyIncreaseLabel(item.productName)}
            accessibilityRole="button"
          >
            <Text style={styles.qtyButtonText}>+</Text>
          </TouchableOpacity>
        </View>

        <Text
          style={styles.lineTotal}
          accessibilityLabel={`السعر: ${lineTotal.toFixed(2)} جنيه`}
        >
          {lineTotal.toFixed(2)} ج.م
        </Text>

        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => removeItem(item.id)}
          accessibilityLabel={cartRemoveLabel(item.productName)}
          accessibilityRole="button"
        >
          <Text style={styles.deleteButtonText}>حذف</Text>
        </TouchableOpacity>
      </View>
    )
  }

  function renderSectionFooter({ section }: { section: MerchantSection }) {
    return (
      <View style={styles.subtotalRow}>
        <Text style={styles.subtotalText}>
          المجموع: {section.subtotal.toFixed(2)} ج.م
        </Text>
      </View>
    )
  }

  function renderSectionSeparator() {
    return <View style={styles.sectionDivider} />
  }

  return (
    <SectionList
      sections={sections}
      keyExtractor={(item) => item.id}
      renderSectionHeader={renderSectionHeader}
      renderItem={renderItem}
      renderSectionFooter={renderSectionFooter}
      SectionSeparatorComponent={renderSectionSeparator}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={[
        styles.listContent,
        isTablet && styles.listContentTablet,
      ]}
    />
  )
}

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: spacing.md,
  },
  listContentTablet: {
    paddingHorizontal: spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
  },
  sectionHeaderTablet: {
    paddingHorizontal: spacing.xl,
  },
  merchantPhoto: {
    marginEnd: spacing.sm,
  },
  merchantImage: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  merchantImagePlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  merchantInitial: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: '#FFFFFF',
  },
  merchantName: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.background,
    minHeight: 48,
  },
  itemRowUnavailable: {
    borderWidth: 1,
    borderColor: colors.error,
    borderRadius: 8,
    marginHorizontal: spacing.sm,
    marginVertical: 2,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    color: colors.text,
  },
  unavailableText: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: colors.error,
    marginTop: 2,
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.sm,
  },
  qtyButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: colors.surface,
  },
  qtyButtonText: {
    fontSize: 20,
    fontFamily: 'Tajawal_700Bold',
    color: colors.primary,
  },
  qtyText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    minWidth: 32,
    textAlign: 'center',
  },
  lineTotal: {
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    color: colors.text,
    minWidth: 70,
    textAlign: 'left',
  },
  deleteButton: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButtonText: {
    fontSize: 13,
    fontFamily: 'Tajawal_500Medium',
    color: colors.error,
  },
  subtotalRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    alignItems: 'flex-start',
    backgroundColor: colors.background,
  },
  subtotalText: {
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    color: colors.textSecondary,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: '#E0E0E0',
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm,
  },
})
