/**
 * ShopProductCard — Story 3.3 AC5
 *
 * Displays a product summary in the home screen product grid.
 * Supports a skeleton loading variant.
 *
 * NFR-05.1: Full Arabic (ar-EG), RTL layout.
 * NFR-05.3: Minimum touch target 48dp on action button.
 */
import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { lightColors as colors, spacing, SkeletonPlaceholder, productItemLabel, addToCartLabel } from '@hamama/ui'
import type { ProductSummary } from '@hamama/shared-types'

interface ShopProductCardProps {
  product?: ProductSummary
  loading?: boolean
  onAddToCart?: (product: ProductSummary) => void
  flashDeal?: { discountPercent: number; dealPrice: number }
}

export function ShopProductCard({ product, loading, onAddToCart, flashDeal }: ShopProductCardProps) {
  if (loading || !product) {
    return (
      <View style={styles.card}>
        <SkeletonPlaceholder width="100%" height={20} style={{ marginBottom: spacing.sm }} />
        <SkeletonPlaceholder width="60%" height={16} style={{ marginBottom: spacing.sm }} />
        <SkeletonPlaceholder width="80%" height={14} style={{ marginBottom: spacing.sm }} />
        <SkeletonPlaceholder width="50%" height={40} />
      </View>
    )
  }

  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={productItemLabel(product.name, flashDeal?.dealPrice ?? product.price, product.merchantName)}
    >
      {/* Story 12.7: Dark-store fulfillment badge */}
      {product.fulfillmentSource === 'hamama_dark_store' && (
        <View style={styles.darkStoreBadge} accessibilityLabel="من حمامة">
          <Text style={styles.darkStoreBadgeText}>🕊️ من حمامة</Text>
        </View>
      )}
      {/* Story 11.5: Flash deal badge */}
      {flashDeal && (
        <View style={styles.flashBadge}>
          <Text style={styles.flashBadgeText}>🔥 -{flashDeal.discountPercent}%</Text>
        </View>
      )}
      <Text style={styles.name} numberOfLines={2}>
        {product.name}
      </Text>
      {flashDeal ? (
        <View style={styles.flashPriceRow}>
          <Text style={styles.flashPrice}>{flashDeal.dealPrice.toFixed(2)} ج.م</Text>
          <Text style={styles.originalPriceStrike}>{product.price.toFixed(2)}</Text>
        </View>
      ) : (
        <Text style={styles.price}>
          {product.price.toFixed(2)} ج.م
        </Text>
      )}
      <Text style={styles.merchant} numberOfLines={1}>
        {product.fulfillmentSource === 'hamama_dark_store' && product.darkStoreNameAr
          ? product.darkStoreNameAr
          : product.merchantName}
      </Text>
      {/* Story 12.7: ETA chip for dark-store products */}
      {product.fulfillmentSource === 'hamama_dark_store' && product.etaMinutes != null && (
        <Text style={styles.etaChip} accessibilityLabel={`جاهز خلال ${product.etaMinutes} دقيقة`}>
          ⚡ جاهز خلال {product.etaMinutes} دقيقة
        </Text>
      )}
      {product.ratingSummary && (
        <Text style={styles.rating} numberOfLines={1} accessibilityLabel={
          product.ratingSummary.averageRating !== null
            ? `تقييم ${product.ratingSummary.averageRating.toFixed(1)} من ${product.ratingSummary.reviewCount} تقييم`
            : product.ratingSummary.displayLabel ?? undefined
        }>
          {product.ratingSummary.averageRating !== null
            ? `★ ${product.ratingSummary.averageRating.toFixed(1)}  (${product.ratingSummary.reviewCount})`
            : product.ratingSummary.displayLabel}
        </Text>
      )}
      <TouchableOpacity
        style={styles.addButton}
        onPress={() => onAddToCart?.(product)}
        accessibilityRole="button"
        accessibilityLabel={addToCartLabel(product.name)}
      >
        <Text style={styles.addButtonText}>إضافة</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    margin: spacing.xs,
    minHeight: 160,
  },
  name: {
    fontSize: 16,
    fontFamily: 'Tajawal_500Medium',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  price: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  flashBadge: {
    alignSelf: 'flex-end',
    backgroundColor: '#FF6D00',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginBottom: spacing.xs,
  },
  flashBadgeText: {
    fontSize: 11,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  flashPriceRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    marginBottom: spacing.xs,
  },
  flashPrice: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: '#E65100',
  },
  originalPriceStrike: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textDecorationLine: 'line-through',
  },
  merchant: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  rating: {
    fontSize: 11,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    writingDirection: 'rtl',
  },
  addButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
  addButtonText: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: colors.onPrimary,
  },
  // Story 12.7: Dark-store badge — terracotta-gold brand color
  darkStoreBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#C47B2B',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginBottom: spacing.xs,
  },
  darkStoreBadgeText: {
    fontSize: 11,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  // Story 12.7: ETA chip for dark-store products
  etaChip: {
    fontSize: 11,
    fontFamily: 'Tajawal_500Medium',
    color: '#C47B2B',
    marginBottom: spacing.xs,
  },
})
