/**
 * Search Screen — Story 3.4 AC1–AC7
 *
 * Full product search across all neighborhood merchants.
 * Features: debounced search, recent searches, 2-column results grid,
 * skeleton loading, empty state, offline state, add-to-cart with micro-animation.
 */
import React, { useState, useCallback, useRef, useEffect } from 'react'
import {
  View,
  TextInput,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Platform,
  ToastAndroid,
  Alert,
} from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { lightColors as colors, spacing, useTablet } from '@hamama/ui'
import type { ProductSummary } from '@hamama/shared-types'
import { useNetInfo } from '@react-native-community/netinfo'
import { ShopProductCard } from '../../components/ShopProductCard'
import { EmptyStateScreen } from '../../components/EmptyStateScreen'
import { CartBadge } from '../../components/CartBadge'
import { useCartStore } from '../../stores/cart.store'
import { useDebounce } from '../../hooks/useDebounce'
import { useProductSearch } from '../../hooks/useProductSearch'
import { useRecentSearches } from '../../hooks/useRecentSearches'

export default function SearchScreen() {
  // Story 12.3: accept prefilled query from voice-order low-confidence fallback
  const { q: initialQuery, voiceFallback } = useLocalSearchParams<{
    q?: string
    voiceFallback?: string
  }>()

  const [query, setQuery] = useState(initialQuery ?? '')
  const debouncedQuery = useDebounce(query, 300)
  const netInfo = useNetInfo()
  const isOffline = netInfo.isConnected === false
  const searchQuery = query.trim().length === 0 ? '' : debouncedQuery.trim()
  const { data, isLoading, isError, refetch } = useProductSearch(searchQuery, { enabled: !isOffline })
  const { recentSearches, addSearch, clearSearches } = useRecentSearches()
  const addItem = useCartStore((s) => s.addItem)
  const isTablet = useTablet()
  const numColumns = isTablet ? 3 : 2

  // Track if search has returned successfully to save to recent
  const lastSavedQuery = useRef('')

  // Save successful searches to recent (via useEffect to avoid side effects during render)
  useEffect(() => {
    if (
      data &&
      data.products.length > 0 &&
      searchQuery.length >= 1 &&
      lastSavedQuery.current !== searchQuery
    ) {
      lastSavedQuery.current = searchQuery
      addSearch(searchQuery)
    }
  }, [data, searchQuery, addSearch])

  const handleClear = useCallback(() => {
    setQuery('')
    lastSavedQuery.current = ''
  }, [])

  const handleRecentTap = useCallback((recent: string) => {
    setQuery(recent)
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

  const showRecent = recentSearches.length > 0 && (query.trim().length === 0 || isOffline)
  const showResults = searchQuery.length >= 1 && !isOffline && !isLoading && data && data.products.length > 0
  const showEmpty = searchQuery.length >= 1 && !isOffline && !isLoading && data && data.products.length === 0
  const showLoading = searchQuery.length >= 1 && !isOffline && isLoading

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchBarContainer}>
        <TextInput
          style={styles.input}
          placeholder="دور على أي حاجة..."
          placeholderTextColor={colors.textSecondary}
          value={query}
          onChangeText={setQuery}
          autoFocus
          accessibilityLabel="بحث عن منتجات"
          returnKeyType="search"
        />
        {query.length > 0 && (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={handleClear}
            accessibilityRole="button"
            accessibilityLabel="مسح البحث"
          >
            <Text style={styles.clearButtonText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Offline State */}
      {isOffline && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>
            مفيش إنترنت — جرب لما الاتصال يرجع
          </Text>
        </View>
      )}

      {/* Voice fallback banner — Story 12.3 AC3 */}
      {voiceFallback === '1' && (
        <View style={styles.voiceFallbackBanner}>
          <Text style={styles.voiceFallbackText}>جربنا نفهم — جرب تكتب</Text>
        </View>
      )}

      {/* Recent Searches */}
      {showRecent && (
        <View style={styles.recentSection}>
          <View style={styles.recentHeader}>
            <Text style={styles.recentTitle}>بحث سابق</Text>
            <TouchableOpacity onPress={clearSearches} accessibilityRole="button">
              <Text style={styles.clearHistoryLink}>مسح السجل</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.recentChips}>
            {recentSearches.map((recent) => (
              <TouchableOpacity
                key={recent}
                style={styles.chip}
                onPress={() => handleRecentTap(recent)}
                accessibilityRole="button"
                accessibilityLabel={`بحث عن ${recent}`}
              >
                <Text style={styles.chipText}>{recent}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Loading Skeleton */}
      {showLoading && (
        <FlatList
          data={[1, 2, 3, 4, 5, 6]}
          numColumns={numColumns}
          key={`skeleton-${numColumns}`}
          keyExtractor={(item) => `skeleton-${item}`}
          renderItem={() => <ShopProductCard loading />}
          contentContainerStyle={styles.grid}
        />
      )}

      {/* Search Results */}
      {showResults && (
        <>
          <Text
            style={styles.resultCount}
            accessibilityLiveRegion="polite"
          >
            {data.total} نتيجة
          </Text>
          <FlatList
            data={data.products}
            numColumns={numColumns}
            key={`results-${numColumns}`}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <AnimatedProductCard product={item} onAddToCart={handleAddToCart} />
            )}
            contentContainerStyle={styles.grid}
            getItemLayout={(_, index) => ({
              length: 180,
              offset: 180 * Math.floor(index / numColumns),
              index,
            })}
          />
        </>
      )}

      {/* Empty State — AC2: مسح البحث button clears the query */}
      {showEmpty && (
        <EmptyStateScreen variant="no-results" query={searchQuery} onAction={handleClear} />
      )}

      {/* Error / Offline State — AC4: حاول تاني retry */}
      {isError && !isOffline && (
        <EmptyStateScreen variant="offline" onAction={() => { void refetch() }} />
      )}

      {/* Cart Badge FAB */}
      <CartBadge />
    </View>
  )
}

/**
 * AnimatedProductCard — wraps ShopProductCard with scale pulse micro-animation on add-to-cart.
 * Story 3.4 AC5 / Task 8.
 */
function AnimatedProductCard({
  product,
  onAddToCart,
}: {
  product: ProductSummary
  onAddToCart: (product: ProductSummary) => void
}) {
  const scaleAnim = useRef(new Animated.Value(1)).current

  const handleAdd = useCallback(
    (p: ProductSummary) => {
      // Scale pulse: 1.0 → 1.05 → 1.0 (200ms)
      Animated.sequence([
        Animated.spring(scaleAnim, {
          toValue: 1.05,
          useNativeDriver: true,
          speed: 50,
          bounciness: 0,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
          speed: 50,
          bounciness: 0,
        }),
      ]).start()

      onAddToCart(p)
    },
    [onAddToCart, scaleAnim],
  )

  return (
    <Animated.View style={{ flex: 1, transform: [{ scale: scaleAnim }] }}>
      <ShopProductCard product={product} onAddToCart={handleAdd} />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: spacing.xxl,
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.text,
    textAlign: 'right',
    minHeight: 48,
  },
  clearButton: {
    position: 'absolute',
    left: spacing.sm,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    width: 48,
    minHeight: 48,
  },
  clearButtonText: {
    fontSize: 18,
    color: colors.textSecondary,
    fontFamily: 'Tajawal_400Regular',
  },
  offlineBanner: {
    backgroundColor: '#FFF3E0',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginHorizontal: spacing.lg,
    borderRadius: 8,
    marginBottom: spacing.md,
  },
  offlineText: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: '#E65100',
    textAlign: 'right',
  },
  // Story 12.3: voice fallback hint banner
  voiceFallbackBanner: {
    backgroundColor: '#E3F2FD',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginHorizontal: spacing.lg,
    borderRadius: 8,
    marginBottom: spacing.md,
  },
  voiceFallbackText: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: '#1565C0',
    textAlign: 'right',
  },
  recentSection: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  recentTitle: {
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    color: colors.text,
  },
  clearHistoryLink: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.primary,
  },
  recentChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chip: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    minHeight: 48,
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.text,
  },
  grid: {
    paddingHorizontal: spacing.sm,
    paddingBottom: 100, // Space for CartBadge FAB
  },
  resultCount: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  errorText: {
    fontSize: 16,
    fontFamily: 'Tajawal_500Medium',
    color: colors.error,
    textAlign: 'center',
  },
})
