/**
 * Tier Progression Screen — Story 6.7: VIP Driver Tier & Progression Screen
 *
 * Shows the three driver tiers (سائق عادي / سائق نجم / سائق VIP) with criteria,
 * highlights the driver's current tier with أنت هنا, and shows progress toward
 * the next tier in Arabic.
 *
 * AC1: Three tiers displayed in order.
 * AC2: Each tier's entry criteria are shown.
 * AC3: Current tier highlighted; next-tier progress shown.
 *
 * NFR-05.1: Arabic (ar-EG) primary language.
 * NFR-05.3: Minimum 48dp touch targets.
 * NFR-05.4: RTL layout.
 */
import React, { useState, useEffect } from 'react'
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native'
import { useRouter } from 'expo-router'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { getDriverTierProgress } from '@hamama/api-client'
import type { DriverTierProgressApiResponse } from '@hamama/api-client'

type DriverTier = 'standard' | 'star' | 'vip'

interface TierDefinition {
  key: DriverTier
  label: string
  emoji: string
  criteriaLines: string[]
  badgeColor: string
  badgeBorder: string
  badgeText: string
}

const TIER_DEFINITIONS: TierDefinition[] = [
  {
    key: 'standard',
    label: 'سائق عادي',
    emoji: '🚗',
    criteriaLines: ['جميع السائقين النشطين والمتحققين'],
    badgeColor: '#F5F5F5',
    badgeBorder: '#D4D4D4',
    badgeText: '#666666',
  },
  {
    key: 'star',
    label: 'سائق نجم',
    emoji: '⭐',
    criteriaLines: [
      'متوسط تقييم ≥ 4.8',
      'على آخر 50 توصيلة مُقيَّمة أو أكثر',
    ],
    badgeColor: '#FFF9E6',
    badgeBorder: '#F5C518',
    badgeText: '#B7860B',
  },
  {
    key: 'vip',
    label: 'سائق VIP',
    emoji: '👑',
    criteriaLines: [
      'متوسط تقييم ≥ 4.9',
      'على آخر 200 توصيلة مُقيَّمة أو أكثر',
      'معدل إنجاز ≥ 95%',
      'خبرة ≥ 3 أشهر',
    ],
    badgeColor: '#F0F0FF',
    badgeBorder: '#6B5CE7',
    badgeText: '#4A3FBE',
  },
]

function formatCompletionRate(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`
}

function formatRating(val: number | null): string {
  if (val === null) return '—'
  return val.toFixed(2)
}

function ratingGapText(gap: number): string {
  if (gap <= 0) return 'تجاوزت المطلوب ✓'
  return `تحتاج ${gap.toFixed(2)} نقطة أكثر في التقييم`
}

function buildProgressLines(progress: DriverTierProgressApiResponse): string[] {
  const { currentTier, nextTierGaps } = progress

  if (currentTier === 'vip') {
    return ['أنت في أعلى مستوى — استمر في التميز! 🎉']
  }

  if (!nextTierGaps) return []

  const lines: string[] = []

  if (currentTier === 'standard') {
    if (nextTierGaps.ratingsNeededCount !== null && nextTierGaps.ratingsNeededCount > 0) {
      lines.push(`تحتاج ${nextTierGaps.ratingsNeededCount} توصيلة مُقيَّمة أكثر للوصول للحد الأدنى`)
    } else {
      lines.push('✓ عدد التوصيلات المطلوبة مكتمل')
    }
    lines.push(ratingGapText(nextTierGaps.ratingGap))
  } else if (currentTier === 'star') {
    if (nextTierGaps.ratingsNeededCount !== null && nextTierGaps.ratingsNeededCount > 0) {
      lines.push(`تحتاج ${nextTierGaps.ratingsNeededCount} توصيلة مُقيَّمة أكثر للـ VIP`)
    } else {
      lines.push('✓ عدد التوصيلات مكتمل')
    }
    lines.push(ratingGapText(nextTierGaps.ratingGap))

    if ((nextTierGaps.completionRateGap ?? 0) > 0) {
      lines.push(
        `معدل الإنجاز الحالي ${formatCompletionRate(progress.completionRate)} — تحتاج ≥ 95%`,
      )
    } else {
      lines.push(`✓ معدل الإنجاز ${formatCompletionRate(progress.completionRate)}`)
    }

    if ((nextTierGaps.tenureMonthsGap ?? 0) > 0) {
      lines.push(`تحتاج ${nextTierGaps.tenureMonthsGap} شهر خبرة إضافي`)
    } else {
      lines.push('✓ مدة الخبرة مكتملة')
    }
  }

  return lines
}

export default function TierProgressScreen() {
  const router = useRouter()
  const [progress, setProgress] = useState<DriverTierProgressApiResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    const load = async () => {
      try {
        const auth = getAuth()
        const user = auth.currentUser
        if (!user) return
        const idToken = await user.getIdToken()
        const data = await getDriverTierProgress(idToken)
        setProgress(data)
      } catch {
        setError(true)
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      accessibilityLabel="شاشة مستواك كسائق"
    >
      {/* Header */}
      <TouchableOpacity
        onPress={() => router.back()}
        style={styles.backButton}
        accessibilityRole="button"
        accessibilityLabel="رجوع"
      >
        <Text style={styles.backChevron}>›</Text>
        <Text style={styles.backLabel}>رجوع</Text>
      </TouchableOpacity>

      <Text style={styles.title}>مستواك كسائق</Text>
      <Text style={styles.subtitle}>اعرف شروط الترقية والوصول لأعلى مستوى</Text>

      {loading && (
        <ActivityIndicator
          color={colors.primary}
          size="large"
          style={styles.loader}
          accessibilityLabel="جاري التحميل"
        />
      )}

      {error && !loading && (
        <Text style={styles.errorText}>مش قادر يحمّل البيانات — حاول تاني</Text>
      )}

      {/* Tier cards */}
      {TIER_DEFINITIONS.map((tier) => {
        const isCurrent = progress?.currentTier === tier.key
        return (
          <View
            key={tier.key}
            style={[
              styles.tierCard,
              isCurrent && styles.tierCardCurrent,
              { borderColor: isCurrent ? tier.badgeBorder : colors.border },
            ]}
            accessibilityRole="text"
            accessibilityLabel={`مستوى ${tier.label}${isCurrent ? ' — أنت هنا' : ''}`}
          >
            {/* Tier header */}
            <View style={styles.tierCardHeader}>
              <Text style={styles.tierEmoji}>{tier.emoji}</Text>
              <Text style={[styles.tierLabel, { color: tier.badgeText }]}>{tier.label}</Text>
              {isCurrent && (
                <View
                  style={[
                    styles.currentBadge,
                    { backgroundColor: tier.badgeColor, borderColor: tier.badgeBorder },
                  ]}
                >
                  <Text style={[styles.currentBadgeText, { color: tier.badgeText }]}>
                    أنت هنا
                  </Text>
                </View>
              )}
            </View>

            {/* Criteria */}
            {tier.criteriaLines.map((line, i) => (
              <Text key={i} style={styles.criteriaLine}>
                {'• '}{line}
              </Text>
            ))}
          </View>
        )
      })}

      {/* Progress toward next tier */}
      {!loading && !error && progress && progress.currentTier !== 'vip' && (
        <View style={styles.progressSection}>
          <Text style={styles.progressTitle}>تقدمك نحو المستوى التالي</Text>
          {buildProgressLines(progress).map((line, i) => (
            <Text key={i} style={styles.progressLine}>
              {line}
            </Text>
          ))}
        </View>
      )}

      {!loading && !error && progress?.currentTier === 'vip' && (
        <View style={styles.progressSection}>
          {buildProgressLines(progress).map((line, i) => (
            <Text key={i} style={[styles.progressLine, styles.progressLineVip]}>
              {line}
            </Text>
          ))}
        </View>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contentContainer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
    minHeight: 44,
  },
  backChevron: {
    fontSize: 24,
    color: colors.primary,
    transform: [{ rotate: '180deg' }],
    marginLeft: spacing.xs,
  },
  backLabel: {
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.primary,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.lg,
  },
  loader: {
    marginVertical: spacing.xl,
  },
  errorText: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.error,
    textAlign: 'right',
    marginBottom: spacing.lg,
  },
  tierCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
    backgroundColor: colors.surface ?? '#FFFFFF',
  },
  tierCardCurrent: {
    borderWidth: 2,
  },
  tierCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: spacing.sm,
    gap: spacing.xs,
  },
  tierEmoji: {
    fontSize: 22,
  },
  tierLabel: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    marginRight: spacing.xs,
  },
  currentBadge: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  currentBadgeText: {
    fontSize: 12,
    fontFamily: 'Tajawal_700Bold',
  },
  criteriaLine: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    lineHeight: 22,
  },
  progressSection: {
    backgroundColor: colors.surface ?? '#F9FAFB',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  progressTitle: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  progressLine: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    lineHeight: 24,
  },
  progressLineVip: {
    color: '#4A3FBE',
    fontFamily: 'Tajawal_700Bold',
    fontSize: 15,
  },
})
