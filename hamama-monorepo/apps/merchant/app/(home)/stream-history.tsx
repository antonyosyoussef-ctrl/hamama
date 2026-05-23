/**
 * StreamHistoryScreen (Merchant) — Story 14-3: Live Kitchen Streaming
 *
 * AC7: Merchant sees list of past streams with:
 *   - Date and duration
 *   - Peak viewers
 *   - Orders placed during stream
 *   - Save-recording flag
 *
 * NFR-05.1: All UI strings in Arabic (ar-EG).
 * NFR-05.3: Minimum touch target 48dp.
 */
import React from 'react'
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native'
import { useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { getMerchantStreamHistory } from '@hamama/api-client'
import type { StreamHistoryItem } from '@hamama/shared-types'

function formatDate(isoString: string): string {
  const date = new Date(isoString)
  return date.toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function StreamHistoryScreen() {
  const router = useRouter()

  const { data, isLoading } = useQuery({
    queryKey: ['merchant', 'stream-history'],
    queryFn: async () => {
      const idToken = await getAuth().currentUser!.getIdToken()
      return getMerchantStreamHistory(idToken)
    },
    staleTime: 30_000,
  })

  function renderItem({ item }: { item: StreamHistoryItem }) {
    const durationLabel =
      item.durationMinutes != null
        ? `${item.durationMinutes} دقيقة`
        : 'لا يزال مباشراً'

    return (
      <View style={styles.card}>
        <Text style={styles.cardDate}>{formatDate(item.startedAt)}</Text>
        <View style={styles.cardStats}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{durationLabel}</Text>
            <Text style={styles.statLabel}>المدة</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{item.peakViewers}</Text>
            <Text style={styles.statLabel}>ذروة المشاهدين</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{item.totalOrdersDuringStream}</Text>
            <Text style={styles.statLabel}>أوردر أثناء البث</Text>
          </View>
        </View>
        {item.saveRecording && (
          <Text style={styles.recordingBadge}>🎥 محفوظ كـ VOD</Text>
        )}
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="رجوع"
          style={styles.backButton}
        >
          <Text style={styles.backText}>→</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>بثوثي السابقة</Text>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={data?.sessions ?? []}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>📹</Text>
              <Text style={styles.emptyText}>لم تبث بعد</Text>
              <Text style={styles.emptySubtext}>ابدأ بثك الأول من شاشة البث المباشر</Text>
            </View>
          }
        />
      )}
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
    paddingTop: spacing.xxl,
    paddingBottom: spacing.md,
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    minWidth: 48,
    minHeight: 48,
    justifyContent: 'center',
  },
  backText: {
    color: colors.text,
    fontSize: 20,
  },
  headerTitle: {
    flex: 1,
    color: colors.text,
    fontSize: 20,
    fontFamily: 'Tajawal_700Bold',
    textAlign: 'right',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardDate: {
    color: colors.textSecondary,
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    marginBottom: spacing.sm,
    textAlign: 'right',
  },
  cardStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  stat: {
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    color: colors.text,
    fontSize: 20,
    fontFamily: 'Tajawal_700Bold',
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
  },
  recordingBadge: {
    color: colors.primary,
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    marginTop: spacing.sm,
    textAlign: 'right',
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: spacing.xxl * 2,
    gap: spacing.md,
  },
  emptyIcon: {
    fontSize: 48,
  },
  emptyText: {
    color: colors.text,
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
  },
  emptySubtext: {
    color: colors.textSecondary,
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    textAlign: 'center',
  },
})
