/**
 * Category Screen — Story 3.5 AC1–AC8
 *
 * Full category browsing implementation.
 * Shows products for a specific category in a 2-column grid (3 on tablet).
 * Supports category switching, empty state, loading, offline.
 */
import React, { useState, useCallback } from 'react'
import {
  View,
  Text,
  FlatList,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ToastAndroid,
  Alert,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useNetInfo } from '@react-native-community/netinfo'
import { lightColors as colors, spacing, SkeletonPlaceholder, useTablet } from '@hamama/ui'
import { ShopProductCard } from '../../components/ShopProductCard'
import { EmptyStateScreen } from '../../components/EmptyStateScreen'
import { CartBadge } from '../../components/CartBadge'
import { useCategoryProducts } from '../../hooks/useCategoryProducts'
import { useCartStore } from '../../stores/cart.store'
import type { ProductSummary } from '@hamama/shared-types'

// ─── Constants ────────────────────────────────────────────────────────────────

interface CategoryInfo {
  key: string
  icon: string
  label: string
}

const CATEGORIES: CategoryInfo[] = [
  { key: 'dairy', icon: '🥛', label: 'ألبان' },
  { key: 'grocery', icon: '🧺', label: 'بقالة' },
  { key: 'pharmacy', icon: '💊', label: 'صيدلية' },
  { key: 'produce', icon: '🥦', label: 'خضار' },
  { key: 'meals', icon: '🍽️', label: 'أكل' },
]

const CATEGORY_LABELS: Record<string, string> = {
  dairy: 'ألبان',
  grocery: 'بقالة',
  pharmacy: 'صيدلية',
  produce: 'خضار',
  meals: 'أكل',
}

const ADJACENT_CATEGORIES: Record<string, { key: string; label: string }> = {
  dairy: { key: 'grocery', label: 'بقالة' },
  grocery: { key: 'produce', label: 'خضار' },
  pharmacy: { key: 'grocery', label: 'بقالة' },
  produce: { key: 'dairy', label: 'ألبان' },
  meals: { key: 'grocery', label: 'بقالة' },
}

const TERRACOTTA_GOLD = '#C17D3C'

// ─── Skeleton Grid ────────────────────────────────────────────────────────────

function SkeletonGrid({ numColumns }: { numColumns: number }) {
  return (
    <View style={styles.skeletonGrid}>
      {Array.from({ length: 6 }).map((_, i) => (
        <View key={i} style={[styles.skeletonCard, { width: `${100 / numColumns - 2}%` }]}>
          <SkeletonPlaceholder width="100%" height={20} style={{ marginBottom: spacing.sm }} />
          <SkeletonPlaceholder width="60%" height={16} style={{ marginBottom: spacing.sm }} />
          <SkeletonPlaceholder width="80%" height={14} style={{ marginBottom: spacing.sm }} />
          <SkeletonPlaceholder width="50%" height={40} />
        </View>
      ))}
    </View>
  )
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function CategoryScreen() {
  const { name } = useLocalSearchParams<{ name: string }>()
  const router = useRouter()
  const isTablet = useTablet()
  const netInfo = useNetInfo()
  const numColumns = isTablet ? 3 : 2

  const [activeCategory, setActiveCategory] = useState(name ?? 'grocery')
  const { data, isLoading, isError } = useCategoryProducts(activeCategory)
  const addItem = useCartStore((s) => s.addItem)

  const arabicLabel = CATEGORY_LABELS[activeCategory] ?? activeCategory

  const handleCategoryPress = useCallback((key: string) => {
    setActiveCategory(key)
  }, [])

  const handleAddToCart = useCallback(
    (product: ProductSummary) => {
      const success = addItem({
        id: `${product.id}-${Date.now()}`,
        productId: product.id,
        merchantId: product.merchantId,
        quantity: 1,
        unitPrice: product.price,
        productName: product.name,
        merchantName: product.merchantName,
      })
      if (!success) {
        const msg = 'السلة ممكن تشيل منتجات من ٣ محلات بس'
        if (Platform.OS === 'android') {
          ToastAndroid.show(msg, ToastAndroid.SHORT)
        } else {
          Alert.alert('', msg)
        }
      }
    },
    [addItem],
  )

  const handleAdjacentPress = useCallback(() => {
    const adjacent = ADJACENT_CATEGORIES[activeCategory]
    if (adjacent) {
      setActiveCategory(adjacent.key)
    }
  }, [activeCategory])

  const isOffline = netInfo.isConnected === false

  // ─── Render Content ───────────────────────────────────────────────────────

  const renderContent = () => {
    if (isOffline) {
      return (
        <View style={styles.offlineContainer}>
          <Text style={styles.offlineText}>مفيش إنترنت — جرب لما الاتصال يرجع</Text>
        </View>
      )
    }

    if (isLoading) {
      return <SkeletonGrid numColumns={numColumns} />
    }

    if (isError) {
      return (
        <View style={styles.offlineContainer}>
          <Text style={styles.offlineText}>حصل خطأ — جرب تاني</Text>
        </View>
      )
    }

    const products = data?.products ?? []

    if (products.length === 0) {
      const adjacent = ADJACENT_CATEGORIES[activeCategory]
      return (
        <View style={styles.emptyContainer}>
          <EmptyStateScreen variant="no-results" query={arabicLabel} />
          <Text style={styles.emptyMessage}>
            مفيش {arabicLabel} متاحة دلوقتي
          </Text>
          {adjacent && (
            <TouchableOpacity
              onPress={handleAdjacentPress}
              style={styles.suggestionButton}
              accessibilityRole="button"
              accessibilityLabel={`جرّب ${adjacent.label}`}
            >
              <Text style={styles.suggestionText}>جرّب {adjacent.label}</Text>
            </TouchableOpacity>
          )}
        </View>
      )
    }

    return (
      <>
        <Text
          style={styles.resultCount}
          accessibilityLiveRegion="polite"
        >
          {data?.total ?? products.length} نتيجة
        </Text>
        <FlatList
          key={`grid-${numColumns}`}
          data={products as ProductSummary[]}
          numColumns={numColumns}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={{ flex: 1 }}>
              <ShopProductCard
                product={item}
                onAddToCart={handleAddToCart}
              />
            </View>
          )}
          contentContainerStyle={styles.gridContent}
          showsVerticalScrollIndicator={false}
        />
      </>
    )
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="رجوع"
        >
          <Text style={styles.backText}>→</Text>
        </TouchableOpacity>
        <Text style={styles.title} accessibilityRole="header">
          منتجات {arabicLabel}
        </Text>
      </View>

      {/* Category Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsContainer}
        accessibilityRole="tablist"
      >
        {CATEGORIES.map((cat) => {
          const isActive = cat.key === activeCategory
          return (
            <TouchableOpacity
              key={cat.key}
              style={[
                styles.chip,
                isActive && styles.chipActive,
              ]}
              onPress={() => handleCategoryPress(cat.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={cat.label}
            >
              <Text style={styles.chipIcon}>{cat.icon}</Text>
              <Text style={[styles.chipLabel, isActive && styles.chipLabelActive]}>
                {cat.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </ScrollView>

      {/* Content */}
      <View style={styles.content}>
        {renderContent()}
      </View>

      {/* Cart FAB */}
      <CartBadge />
    </View>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  backButton: {
    minWidth: 48,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginEnd: spacing.sm,
  },
  backText: {
    fontSize: 24,
    color: colors.text,
  },
  title: {
    fontSize: 20,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    flex: 1,
  },
  chipsContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    minHeight: 48,
    minWidth: 48,
    gap: spacing.xs,
  },
  chipActive: {
    backgroundColor: TERRACOTTA_GOLD,
    borderColor: TERRACOTTA_GOLD,
  },
  chipIcon: {
    fontSize: 18,
  },
  chipLabel: {
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    color: colors.text,
  },
  chipLabelActive: {
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
  },
  resultCount: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  gridContent: {
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  offlineContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  offlineText: {
    fontSize: 16,
    fontFamily: 'Tajawal_500Medium',
    color: colors.textSecondary,
    textAlign: 'center',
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
    textAlign: 'center',
    marginTop: spacing.md,
  },
  suggestionButton: {
    marginTop: spacing.lg,
    backgroundColor: TERRACOTTA_GOLD,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  suggestionText: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: '#FFFFFF',
  },
  skeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  skeletonCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    margin: spacing.xs,
    minHeight: 160,
  },
})
