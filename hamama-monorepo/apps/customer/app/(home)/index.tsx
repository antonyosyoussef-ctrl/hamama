/**
 * Customer Home Screen — Story 3.3: Balanced + Personalized Layout
 *
 * Full home screen implementation with:
 *   AC1: Time-aware personal greeting
 *   AC2: Neighborhood header integration
 *   AC3: Search bar entry point
 *   AC4: Category chips
 *   AC5: Popular products grid
 *   AC6: Reorder shortcut
 *   AC7: Empty state (no shops)
 *   AC8: Tablet responsive layout (3-col ≥600dp)
 *   AC9: Cart badge FAB
 */
import React from 'react'
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  StyleSheet,
  Platform,
  ToastAndroid,
  Alert,
  AccessibilityInfo,
} from 'react-native'
import { useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing, useTablet } from '@hamama/ui'
import { getTimeAwareGreeting } from '../../lib/greeting'
import { NeighborhoodHeader } from '../../components/NeighborhoodHeader'
import { CategoryChips } from '../../components/CategoryChips'
import { ShopProductCard } from '../../components/ShopProductCard'
import { ReorderCard } from '../../components/ReorderCard'
import { EmptyStateScreen } from '../../components/EmptyStateScreen'
import { CartBadge } from '../../components/CartBadge'
import { useCartStore } from '../../stores/cart.store'
import { useLocationStore } from '../../stores/location.store'
import { ORDER_KEYS } from '../../constants/query-keys'
import { getLastOrder, createGroupCart } from '@hamama/api-client'
import { useReorder } from '../../hooks/useReorder'
import { getLoyaltyBalance, getActiveFlashDeals } from '@hamama/api-client'
import type { ProductSummary, RecommendedProduct } from '@hamama/shared-types'
import type { FlashDealApiItem } from '@hamama/api-client'
import { FlashDealsCarousel } from '../../components/FlashDealsCarousel'
import { LiveStreamRow } from '../../components/LiveStreamRow'
import { useRecommendations } from '../../hooks/useRecommendations'
import { useRecommendationAnalytics } from '../../hooks/useRecommendationAnalytics'
import { useCityLaunchGuard } from '../../hooks/useCityLaunchGuard'
import { useNeighborhoodStreams } from '../../hooks/useNeighborhoodStreams'

function isRecommendedProduct(product: ProductSummary): product is RecommendedProduct {
  return 'recommendationSource' in product
}

export default function CustomerHomeScreen() {
  const router = useRouter()
  const isTablet = useTablet()
  const numColumns = isTablet ? 3 : 2 // AC8: Tablet responsive

  const neighborhoodId = useLocationStore((s) => s.neighborhoodId)
  const addItem = useCartStore((s) => s.addItem)
  const auth = getAuth()
  const firstName = auth.currentUser?.displayName?.split(' ')[0] ?? null

  // Story 12.8: Redirect to pre-launch screen if city is not yet live
  const { isPreLaunch, resolved: cityResolved } = useCityLaunchGuard()
  React.useEffect(() => {
    if (cityResolved && isPreLaunch) {
      router.replace('/(home)/pre-launch')
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPreLaunch, cityResolved])

  // Story 3.7: One-tap reorder hook
  const { reorder, isReordering, result: reorderResult, error: reorderError } = useReorder()

  // Story 11.3: Group order — create new group cart
  const [creatingGroupCart, setCreatingGroupCart] = React.useState(false)
  async function handleGroupOrder() {
    if (creatingGroupCart) return
    setCreatingGroupCart(true)
    try {
      const idToken = await auth.currentUser!.getIdToken()
      const cart = await createGroupCart(idToken)
      router.push(`/(home)/group-cart?token=${cart.token}` as never)
    } catch {
      const msg = 'مش قادر أعمل أوردر جماعي دلوقتي'
      if (Platform.OS === 'android') {
        ToastAndroid.show(msg, ToastAndroid.SHORT)
      } else {
        Alert.alert('', msg)
      }
    } finally {
      setCreatingGroupCart(false)
    }
  }

  // Story 12.1: Personalized/fallback recommendations query
  const {
    data: recommendationsData,
    isLoading: productsLoading,
    refetch: refetchProducts,
  } = useRecommendations(10)

  const { trackRecommendationViewed, trackRecommendationAddedToCart } = useRecommendationAnalytics(
    neighborhoodId,
    recommendationsData?.mode,
  )

  // AC6: Last order query
  const {
    data: lastOrderData,
    isLoading: lastOrderLoading,
    refetch: refetchLastOrder,
  } = useQuery({
    queryKey: ORDER_KEYS.lastOrder,
    queryFn: async () => {
      const idToken = await auth.currentUser!.getIdToken()
      return getLastOrder(idToken)
    },
  })

  // Story 11.4: Loyalty balance query
  const { data: loyaltyData } = useQuery({
    queryKey: ['loyalty', 'balance'],
    queryFn: async () => {
      const idToken = await auth.currentUser!.getIdToken()
      return getLoyaltyBalance(idToken)
    },
    staleTime: 60_000,
  })

  // Story 11.5: Flash deals query — polls every 60 seconds
  const { data: flashDealsData } = useQuery({
    queryKey: ['flash-deals', neighborhoodId],
    queryFn: async () => {
      if (!neighborhoodId) return { deals: [] as FlashDealApiItem[] }
      const idToken = await auth.currentUser!.getIdToken()
      return getActiveFlashDeals(idToken, neighborhoodId)
    },
    enabled: !!neighborhoodId,
    staleTime: 60_000,
    refetchInterval: 60_000,
  })
  const flashDeals = flashDealsData?.deals ?? []

  // Story 14-3: Live streams in neighborhood (polls every 15s)
  const { streams: liveStreams } = useNeighborhoodStreams(neighborhoodId)

  const [refreshing, setRefreshing] = React.useState(false)

  async function onRefresh() {
    setRefreshing(true)
    await Promise.all([refetchProducts(), refetchLastOrder()])
    setRefreshing(false)
  }

  const products = recommendationsData?.products ?? []
  const hasProducts = products.length > 0
  const recommendationSectionTitle = recommendationsData?.mode === 'personalized'
    ? 'مختار لك النهارده'
    : 'الأكتر طلباً في حيك'
  const viewedRecommendationKeys = React.useRef(new Set<string>())

  React.useEffect(() => {
    if (!neighborhoodId || !recommendationsData?.mode) return
    for (const product of products) {
      const key = `${recommendationsData.mode}:${neighborhoodId}:${product.id}`
      if (viewedRecommendationKeys.current.has(key)) continue
      viewedRecommendationKeys.current.add(key)
      trackRecommendationViewed(product)
    }
  }, [neighborhoodId, products, recommendationsData?.mode, trackRecommendationViewed])

  // Skeleton placeholders for loading state
  const skeletonData = Array.from({ length: 6 }, (_, i) => ({ id: `skeleton-${i}` }))

  function handleCategoryPress(categoryKey: string) {
    router.push(`/(home)/category?name=${categoryKey}` as never)
  }

  function handleSearchPress() {
    router.push('/(home)/search' as never)
  }

  function handleAddToCart(product: ProductSummary) {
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
      AccessibilityInfo.announceForAccessibility(msg)
      return
    }

    if (isRecommendedProduct(product)) {
      trackRecommendationAddedToCart(product)
    }
  }

  // Story 3.7: One-tap reorder from home screen
  function handleReorder() {
    if (!lastOrderData?.orderId) return
    reorder(lastOrderData.orderId)
  }

  // Story 3.7: Handle reorder result toasts + navigation
  React.useEffect(() => {
    if (!reorderResult) return

    const showToast = (msg: string) => {
      if (Platform.OS === 'android') {
        ToastAndroid.show(msg, ToastAndroid.SHORT)
      } else {
        Alert.alert('', msg)
      }
    }

    if (reorderResult.allUnavailable) {
      showToast('كل المنتجات من الطلب السابق مش متاحة دلوقتي')
      return
    }

    if (reorderResult.addedCount > 0) {
      showToast(`تم إضافة ${reorderResult.addedCount} منتج للسلة`)
    }
    if (reorderResult.excludedCount > 0) {
      showToast(`${reorderResult.excludedCount} منتج مش متاح دلوقتي وماتضافوش`)
    }
    if (reorderResult.merchantLimitExcluded > 0) {
      showToast('بعض المنتجات ماتضافتش — السلة ممكن تشيل منتجات من ٣ محلات بس')
    }

    if (reorderResult.addedCount > 0) {
      router.push('/(home)/cart' as never)
    }
  }, [reorderResult, router])

  // Story 3.7: Handle reorder error toast
  React.useEffect(() => {
    if (!reorderError) return
    const msg = 'مفيش إنترنت — جرّب تاني'
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.SHORT)
    } else {
      Alert.alert('', msg)
    }
    AccessibilityInfo.announceForAccessibility(msg)
  }, [reorderError])

  function renderProductItem({ item }: { item: RecommendedProduct | { id: string } }) {
    if (productsLoading) {
      return <ShopProductCard loading />
    }
    const product = item as RecommendedProduct
    return (
      <ShopProductCard
        product={product}
        {...(product.flashDeal ? { flashDeal: product.flashDeal } : {})}
        onAddToCart={handleAddToCart}
      />
    )
  }

  function renderHeader() {
    return (
      <View>
        {/* AC1: Time-aware greeting */}
        <Text style={styles.greeting}>{getTimeAwareGreeting(firstName)}</Text>

        {/* AC2: Neighborhood header */}
        <NeighborhoodHeader />

        {/* AC3: Search bar */}
        <TouchableOpacity
          style={styles.searchBar}
          onPress={handleSearchPress}
          accessibilityRole="search"
          accessibilityLabel="دور على أي حاجة"
        >
          <Text style={styles.searchPlaceholder}>دور على أي حاجة...</Text>
        </TouchableOpacity>

        {/* Story 11.3: Group Order button */}
        <TouchableOpacity
          style={styles.groupOrderButton}
          onPress={handleGroupOrder}
          disabled={creatingGroupCart}
          accessibilityLabel="ابدأ أوردر جماعي مع أصحابك"
          accessibilityRole="button"
        >
          <Text style={styles.groupOrderButtonText}>🕊️ أوردر جماعي</Text>
        </TouchableOpacity>

        {/* Story 11.4: Loyalty points widget */}
        {loyaltyData !== undefined && (
          <TouchableOpacity
            style={styles.loyaltyWidget}
            onPress={() => router.push('/(profile)/loyalty-history' as never)}
            accessibilityLabel={`رصيدك ${loyaltyData.balance} حمامة بوينت`}
            accessibilityRole="button"
          >
            <Text style={styles.loyaltyWidgetText}>🐦 {loyaltyData.balance} بوينت</Text>
            <Text style={styles.loyaltyWidgetLink}>كيف تكسب أكتر؟</Text>
          </TouchableOpacity>
        )}

        {/* Story 11.5: Flash deals carousel */}
        {flashDeals.length > 0 && (
          <FlashDealsCarousel deals={flashDeals} />
        )}

        {/* Story 14-3: Live kitchen streams — above category chips */}
        <LiveStreamRow streams={liveStreams} />

        {/* AC4: Category chips */}
        <CategoryChips onPress={handleCategoryPress} />

        {/* AC6: Reorder card — Story 3.7: one-tap reorder */}
        <ReorderCard
          lastOrder={lastOrderData ?? null}
          loading={lastOrderLoading}
          reordering={isReordering}
          onReorder={handleReorder}
        />

        {/* AC5: Section title */}
        {hasProducts && (
          <Text style={styles.sectionTitle}>{recommendationSectionTitle}</Text>
        )}

        {/* Story 12.2: Recipe-to-cart entry banner */}
        <TouchableOpacity
          style={styles.recipeBanner}
          onPress={() => router.push('/(home)/recipes' as never)}
          accessibilityRole="button"
          accessibilityLabel="اطبخ في البيت — وصفات حمامة جاهزة للطلب"
        >
          <Text style={styles.recipeBannerTitle}>🍳 اطبخ في البيت</Text>
          <Text style={styles.recipeBannerSub}>وصفات حمامة — ضيف كل المكونات دفعة واحدة</Text>
        </TouchableOpacity>
      </View>
    )
  }

  function renderEmptyState() {
    if (productsLoading) return null
    return <EmptyStateScreen variant="no-shops" />
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={productsLoading ? (skeletonData as unknown as RecommendedProduct[]) : products}
        renderItem={renderProductItem}
        keyExtractor={(item) => item.id}
        numColumns={numColumns}
        key={`grid-${numColumns}`} // Force re-render on column count change
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmptyState}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        columnWrapperStyle={numColumns > 1 ? styles.row : undefined}
      />

      {/* AC9: Cart badge FAB */}
      <CartBadge />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    paddingBottom: spacing.xxl + spacing.xl, // Space for CartBadge FAB
  },
  greeting: {
    fontSize: 22,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.sm,
  },
  searchBar: {
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 48,
    justifyContent: 'center',
  },
  searchPlaceholder: {
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
  },
  groupOrderButton: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    backgroundColor: colors.primary + '15',
    borderRadius: 12,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  groupOrderButtonText: {
    fontSize: 15,
    fontFamily: 'Tajawal_700Bold',
    color: colors.primary,
  },
  loyaltyWidget: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    backgroundColor: '#FFF8E1',
    borderRadius: 12,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#FFD54F',
  },
  loyaltyWidgetText: {
    fontSize: 15,
    fontFamily: 'Tajawal_700Bold',
    color: '#F57F17',
  },
  loyaltyWidgetLink: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  recipeBanner: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    backgroundColor: '#E8F5E9',
    borderRadius: 12,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: '#A5D6A7',
  },
  recipeBannerTitle: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: '#2E7D32',
    textAlign: 'right',
    marginBottom: 2,
  },
  recipeBannerSub: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: '#388E3C',
    textAlign: 'right',
  },
  row: {
    paddingHorizontal: spacing.sm,
  },
})
