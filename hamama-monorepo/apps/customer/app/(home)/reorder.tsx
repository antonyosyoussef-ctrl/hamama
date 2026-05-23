/**
 * Reorder Screen — Story 3.7 AC8
 *
 * Displays the last delivered order details with a one-tap reorder CTA.
 * Shows EmptyStateScreen for customers with no previous orders.
 */
import React from 'react'
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Platform,
  ToastAndroid,
  Alert,
} from 'react-native'
import { useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing, SkeletonPlaceholder } from '@hamama/ui'
import { getLastOrderDetail } from '@hamama/api-client'
import { EmptyStateScreen } from '../../components/EmptyStateScreen'
import { useReorder } from '../../hooks/useReorder'
import { ORDER_KEYS } from '../../constants/query-keys'
import type { ReorderItem } from '@hamama/shared-types'

export default function ReorderScreen() {
  const router = useRouter()
  const auth = getAuth()
  const { reorder, isReordering, result: reorderResult, error: reorderError } = useReorder()

  const {
    data: lastOrder,
    isLoading,
  } = useQuery({
    queryKey: ORDER_KEYS.lastOrderDetail,
    queryFn: async () => {
      const idToken = await auth.currentUser!.getIdToken()
      return getLastOrderDetail(idToken)
    },
  })

  // Handle reorder result toasts + navigation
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

  // Handle reorder error toast
  React.useEffect(() => {
    if (!reorderError) return
    const msg = 'مفيش إنترنت — جرّب تاني'
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.SHORT)
    } else {
      Alert.alert('', msg)
    }
  }, [reorderError])

  function handleReorder() {
    if (!lastOrder?.orderId) return
    reorder(lastOrder.orderId)
  }

  function handleBrowse() {
    router.push('/(home)/' as never)
  }

  // Loading state
  if (isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>طلبك السابق</Text>
        </View>
        <View style={styles.skeletonContainer}>
          <SkeletonPlaceholder width="50%" height={18} style={{ marginBottom: spacing.md }} />
          <SkeletonPlaceholder width="100%" height={60} style={{ marginBottom: spacing.sm }} />
          <SkeletonPlaceholder width="100%" height={60} style={{ marginBottom: spacing.sm }} />
          <SkeletonPlaceholder width="100%" height={60} style={{ marginBottom: spacing.sm }} />
          <SkeletonPlaceholder width="40%" height={20} style={{ marginTop: spacing.md }} />
        </View>
      </View>
    )
  }

  // Empty state: no previous orders
  if (!lastOrder) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>طلبك السابق</Text>
        </View>
        <EmptyStateScreen
          variant="no-history"
          onAction={handleBrowse}
        />
      </View>
    )
  }

  const orderDate = new Date(lastOrder.createdAt).toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  function renderItem({ item }: { item: ReorderItem }) {
    return (
      <View
        style={styles.itemRow}
        accessibilityLabel={`${item.productName} — الكمية: ${item.quantity} — السعر: ${item.unitPrice} جنيه`}
      >
        <View style={styles.itemInfo}>
          <Text style={styles.itemName}>{item.productName}</Text>
          <Text style={styles.itemMerchant}>{item.merchantName}</Text>
        </View>
        <View style={styles.itemMeta}>
          <Text style={styles.itemQty}>× {item.quantity}</Text>
          <Text style={styles.itemPrice}>{item.unitPrice.toFixed(2)} ج.م</Text>
        </View>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>طلبك السابق</Text>
      </View>

      {/* Order date */}
      <Text style={styles.orderDate}>{orderDate}</Text>

      {/* Items list */}
      <FlatList
        data={lastOrder.items}
        renderItem={renderItem}
        keyExtractor={(item) => item.productId}
        contentContainerStyle={styles.listContent}
        ListFooterComponent={
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>المجموع:</Text>
            <Text style={styles.totalAmount}>{lastOrder.totalAmount.toFixed(2)} ج.م</Text>
          </View>
        }
      />

      {/* Sticky bottom CTA */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.reorderButton}
          onPress={handleReorder}
          disabled={isReordering}
          accessibilityRole="button"
          accessibilityLabel="اطلب تاني — إعادة طلبك السابق"
        >
          {isReordering ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <Text style={styles.reorderButtonText}>اطلب تاني</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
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
  headerTitle: {
    fontSize: 24,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
  },
  skeletonContainer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  orderDate: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl + 80, // Space for sticky bottom bar
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.sm,
    minHeight: 48,
  },
  itemInfo: {
    flex: 1,
    marginEnd: spacing.sm,
  },
  itemName: {
    fontSize: 16,
    fontFamily: 'Tajawal_500Medium',
    color: colors.text,
  },
  itemMerchant: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    marginTop: 2,
  },
  itemMeta: {
    alignItems: 'flex-end',
  },
  itemQty: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
  },
  itemPrice: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.surface,
    marginTop: spacing.sm,
  },
  totalLabel: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
  },
  totalAmount: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.primary,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.surface,
  },
  reorderButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  reorderButtonText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: colors.onPrimary,
  },
})
