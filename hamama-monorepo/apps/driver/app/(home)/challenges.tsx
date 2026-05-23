/**
 * ChallengesScreen — Story 14-2: Driver Earnings Gamification Challenges & Bonuses
 *
 * AC1: Shows list of active challenges with name, progress bar, current/target, reward EGP.
 * AC2: "تحدي اليوم" section with up to 2 daily challenges.
 * AC3: "تحدي الأسبوع" section with up to 2 weekly challenges.
 * AC4: Progress refetches every 30 seconds (handled by useDriverChallenges).
 * AC5: Completed challenge shows 🏆 badge with bonus earned.
 *
 * NFR-05.1: All UI strings in Arabic (ar-EG).
 * NFR-05.3: Minimum touch target 48dp.
 */
import React from 'react'
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'
import { useDriverChallenges } from '../../hooks/useDriverChallenges'
import type { DriverChallengeProgress } from '@hamama/shared-types'

// ─── Progress Bar ─────────────────────────────────────────────────────────────

function ProgressBar({
  current,
  target,
  completed,
}: {
  current: number
  target: number
  completed: boolean
}) {
  const pct = Math.min(completed ? 100 : (current / target) * 100, 100)
  return (
    <View style={styles.progressTrack} accessibilityRole="progressbar">
      <View
        style={[
          styles.progressFill,
          { width: `${pct}%` as any },
          completed && styles.progressFillCompleted,
        ]}
      />
    </View>
  )
}

// ─── Challenge Card ───────────────────────────────────────────────────────────

function ChallengeCard({ item }: { item: DriverChallengeProgress }) {
  const isCompleted = item.completed

  return (
    <View
      style={[styles.card, isCompleted && styles.cardCompleted]}
      testID={`challenge-card-${item.challengeId}`}
      accessibilityLabel={`${item.titleAr}، التقدم ${item.currentValue} من ${item.targetValue}`}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>{item.titleAr}</Text>
        {isCompleted ? (
          <Text style={styles.trophyBadge} testID={`trophy-${item.challengeId}`}>
            🏆
          </Text>
        ) : (
          <View style={styles.bonusBadge}>
            <Text style={styles.bonusBadgeText}>+{item.bonusEgp} ج</Text>
          </View>
        )}
      </View>

      <Text style={styles.cardDescription}>{item.descriptionAr}</Text>

      <ProgressBar
        current={item.currentValue}
        target={item.targetValue}
        completed={isCompleted}
      />

      <View style={styles.progressRow}>
        <Text style={styles.progressText} testID={`progress-${item.challengeId}`}>
          {item.currentValue} / {item.targetValue}
        </Text>
        {isCompleted && (
          <Text style={styles.completedText} testID={`completed-label-${item.challengeId}`}>
            مبروك! جمعت +{item.bonusEgp} EGP
          </Text>
        )}
      </View>
    </View>
  )
}

// ─── Empty Section ────────────────────────────────────────────────────────────

function EmptySection({ message }: { message: string }) {
  return (
    <View style={styles.emptySection}>
      <Text style={styles.emptySectionText}>{message}</Text>
    </View>
  )
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ChallengesScreen() {
  const router = useRouter()
  const { data, isLoading, isError, refetch } = useDriverChallenges()

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      testID="challenges-screen"
    >
      {/* ── Header ─────────────────────────────────────────── */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          onPress={() => router.back()}
          accessibilityLabel="رجوع"
          style={styles.backButton}
          testID="back-button"
        >
          <Text style={styles.backIcon}>→</Text>
        </TouchableOpacity>
        <Text style={styles.title}>التحديات</Text>
      </View>

      {/* ── Pending bonus summary ──────────────────────────── */}
      {data && data.pendingBonusEgp > 0 && (
        <View style={styles.pendingBonusBox} testID="pending-bonus-box">
          <Text style={styles.pendingBonusText}>
            🎁 مكافآت في انتظار السحب: {data.pendingBonusEgp.toFixed(2)} جنيه
          </Text>
        </View>
      )}

      {/* ── Loading ─────────────────────────────────────────── */}
      {isLoading && (
        <View style={styles.loadingBox} testID="loading-indicator">
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingText}>جاري التحميل...</Text>
        </View>
      )}

      {/* ── Error ───────────────────────────────────────────── */}
      {isError && !isLoading && (
        <View style={styles.errorBox} testID="error-box">
          <Text style={styles.errorText}>حدث خطأ في تحميل التحديات</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => void refetch()}
            testID="retry-button"
          >
            <Text style={styles.retryText}>إعادة المحاولة</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── Daily challenges ────────────────────────────────── */}
      {!isLoading && !isError && (
        <>
          <Text style={styles.sectionTitle}>تحدي اليوم</Text>
          {data && data.daily.length > 0 ? (
            data.daily.map((item) => (
              <ChallengeCard key={item.challengeId} item={item} />
            ))
          ) : (
            <EmptySection message="مفيش تحديات يومية دلوقتي" />
          )}

          {/* ── Weekly challenges ──────────────────────────── */}
          <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>تحدي الأسبوع</Text>
          {data && data.weekly.length > 0 ? (
            data.weekly.map((item) => (
              <ChallengeCard key={item.challengeId} item={item} />
            ))
          ) : (
            <EmptySection message="مفيش تحديات أسبوعية دلوقتي" />
          )}
        </>
      )}
    </ScrollView>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contentContainer: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  backButton: {
    padding: spacing.sm,
    minWidth: 48,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backIcon: {
    fontSize: 20,
    color: colors.textSecondary,
    transform: [{ scaleX: -1 }],
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    flex: 1,
    textAlign: 'right',
  },
  pendingBonusBox: {
    backgroundColor: colors.primaryLight ?? '#FFF3E0',
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  pendingBonusText: {
    fontSize: 15,
    color: colors.primary,
    fontWeight: '600',
    textAlign: 'right',
  },
  loadingBox: {
    alignItems: 'center',
    marginTop: spacing.xxl,
    gap: spacing.md,
  },
  loadingText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  errorBox: {
    alignItems: 'center',
    marginTop: spacing.xxl,
    gap: spacing.md,
  },
  errorText: {
    color: colors.error ?? '#D32F2F',
    fontSize: 15,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    minHeight: 48,
    justifyContent: 'center',
  },
  retryText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  cardCompleted: {
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    flex: 1,
    textAlign: 'right',
  },
  trophyBadge: {
    fontSize: 22,
    marginLeft: spacing.sm,
  },
  bonusBadge: {
    backgroundColor: '#E8F5E9',
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    marginLeft: spacing.sm,
  },
  bonusBadgeText: {
    fontSize: 13,
    color: '#2E7D32',
    fontWeight: '700',
  },
  cardDescription: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  progressTrack: {
    height: 8,
    backgroundColor: '#E0E0E0',
    borderRadius: 4,
    overflow: 'hidden',
    marginVertical: spacing.xs,
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  progressFillCompleted: {
    backgroundColor: '#4CAF50',
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  progressText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  completedText: {
    fontSize: 12,
    color: '#4CAF50',
    fontWeight: '600',
  },
  emptySection: {
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  emptySectionText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
})
