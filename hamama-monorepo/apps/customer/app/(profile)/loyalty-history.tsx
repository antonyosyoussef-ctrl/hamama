/**
 * Loyalty History Screen — Story 11.4: حمامة بوينتس
 *
 * Shows:
 *   - Current balance + earn rate info
 *   - Paginated transaction history (earned / redeemed / expired)
 *   - Empty state when no transactions yet
 */
import React from 'react'
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
} from 'react-native'
import { useRouter } from 'expo-router'
import { useInfiniteQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { getLoyaltyHistory } from '@hamama/api-client'
import type { LoyaltyTransactionItem } from '@hamama/api-client'

const PAGE_SIZE = 20

export default function LoyaltyHistoryScreen() {
  const router = useRouter()
  const auth = getAuth()

  const {
    data,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ['loyalty', 'history'],
    queryFn: async ({ pageParam = 1 }) => {
      const idToken = await auth.currentUser!.getIdToken()
      return getLoyaltyHistory(idToken, pageParam as number, PAGE_SIZE)
    },
    getNextPageParam: (lastPage) => {
      const loadedSoFar = lastPage.page * lastPage.pageSize
      return loadedSoFar < lastPage.total ? lastPage.page + 1 : undefined
    },
    initialPageParam: 1,
  })

  const balance = data?.pages[0]?.balance ?? 0
  const transactions: LoyaltyTransactionItem[] = data?.pages.flatMap((p) => p.transactions) ?? []

  function typeLabel(type: string) {
    if (type === 'earned') return '+ كسبت'
    if (type === 'redeemed') return '- استخدمت'
    if (type === 'expired') return 'انتهت'
    return type
  }

  function typeColor(type: string) {
    if (type === 'earned') return '#16a34a'
    if (type === 'redeemed') return '#dc2626'
    return '#aaa'
  }

  function renderItem({ item }: { item: LoyaltyTransactionItem }) {
    const date = new Date(item.createdAt).toLocaleDateString('ar-EG', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
    return (
      <View style={styles.txRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.txType}>{typeLabel(item.type)} {Math.abs(item.amount)} بوينت</Text>
          {item.note && <Text style={styles.txNote}>{item.note}</Text>}
          <Text style={styles.txDate}>{date}</Text>
        </View>
        <Text style={[styles.txAmount, { color: typeColor(item.type) }]}>
          {item.amount > 0 ? '+' : ''}{item.amount}
        </Text>
      </View>
    )
  }

  function renderHeader() {
    return (
      <View style={styles.headerCard}>
        <Text style={styles.balanceLabel}>رصيد بوينتسك</Text>
        <Text style={styles.balanceValue}>🐦 {balance} بوينت</Text>
        <Text style={styles.earnInfo}>
          بتكسب 1 بوينت لكل 100 ج.م من قيمة الأوردر{'\n'}
          أقصى خصم 50 بوينت (50 ج.م) لكل طلب{'\n'}
          البوينتس بتنتهي لو ما عملتش أوردر من 90 يوم
        </Text>
      </View>
    )
  }

  function renderEmpty() {
    if (isLoading) return null
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyIcon}>🐦</Text>
        <Text style={styles.emptyText}>لسه ما كسبتش بوينتس!</Text>
        <Text style={styles.emptyHint}>اعمل أوردر وهتشوف بوينتسك هنا</Text>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      {/* Back button */}
      <TouchableOpacity
        onPress={() => router.back()}
        style={styles.backBtn}
        accessibilityLabel="رجوع"
        accessibilityRole="button"
      >
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>

      <Text style={styles.screenTitle}>حمامة بوينتس</Text>

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
      ) : (
        <FlatList
          data={transactions}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={renderHeader}
          ListEmptyComponent={renderEmpty}
          contentContainerStyle={styles.listContent}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) {
              void fetchNextPage()
            }
          }}
          onEndReachedThreshold={0.3}
          ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : null}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background ?? '#fff',
  },
  backBtn: {
    padding: spacing.md,
    paddingBottom: 0,
  },
  backText: {
    fontSize: 16,
    color: colors.primary,
    fontFamily: 'Tajawal-Regular',
  },
  screenTitle: {
    fontSize: 22,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 40,
  },
  headerCard: {
    backgroundColor: '#FFFDE7',
    borderRadius: 16,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: '#FFD54F',
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: '#999',
    marginBottom: 4,
  },
  balanceValue: {
    fontSize: 32,
    fontFamily: 'Tajawal_700Bold',
    color: '#F57F17',
    marginBottom: spacing.sm,
  },
  earnInfo: {
    fontSize: 12,
    fontFamily: 'Tajawal-Regular',
    color: '#888',
    textAlign: 'center',
    lineHeight: 20,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  txType: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
  },
  txNote: {
    fontSize: 12,
    fontFamily: 'Tajawal-Regular',
    color: '#888',
    marginTop: 2,
  },
  txDate: {
    fontSize: 11,
    fontFamily: 'Tajawal-Regular',
    color: '#bbb',
    marginTop: 2,
  },
  txAmount: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    minWidth: 50,
    textAlign: 'right',
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: spacing.md,
  },
  emptyText: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  emptyHint: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: '#888',
    textAlign: 'center',
  },
})
