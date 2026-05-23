/**
 * ReferralScreen — Story 7.3 AC1
 *
 * Displays the customer's referral code and allows them to share it
 * via the native share sheet with Arabic copy.
 * Also shows earned rewards history (AC4).
 *
 * Route: (profile)/referral
 */
import React, { useCallback } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Share,
  ActivityIndicator,
} from 'react-native'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'
import { useReferralCode } from '../../hooks/useReferralCode'
import { useReferralRewards } from '../../hooks/useReferralRewards'

export default function ReferralScreen() {
  const router = useRouter()
  const { code, shareUrl, isLoading: codeLoading } = useReferralCode()
  const { totalEarned, rewards, isLoading: rewardsLoading } = useReferralRewards()

  const handleShare = useCallback(async () => {
    if (!code || !shareUrl) return

    await Share.share(
      {
        message: `جرّب Hamama — أسرع توصيل في حيّك! 🕊️\nاستخدم كود الدعوة ${code} وهتاخد خصم 15 ج.م على أول طلب 🎁\n${shareUrl}`,
        url: shareUrl,
      },
      {
        subject: 'دعوة Hamama',
        dialogTitle: 'شارك كود الدعوة',
      },
    )
  }, [code, shareUrl])

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="رجوع"
        >
          <Text style={styles.backArrow}>→</Text>
        </TouchableOpacity>
        <Text style={styles.title}>دعوة الأصدقاء</Text>
      </View>

      {/* Hero */}
      <View style={styles.heroCard}>
        <Text style={styles.heroIcon}>🕊️</Text>
        <Text style={styles.heroTitle}>ادعو صحابك واكسب</Text>
        <Text style={styles.heroSubtitle}>
          كل صاحب بيشتري لأول مرة — هو بياخد خصم 15 ج.م وإنت بتكسب 15 ج.م مكافأة
        </Text>
      </View>

      {/* Referral Code Card */}
      <View style={styles.codeCard}>
        <Text style={styles.codeLabel}>كود الدعوة بتاعك</Text>
        {codeLoading ? (
          <ActivityIndicator size="large" color={colors.terracottaGold} style={styles.loader} />
        ) : (
          <Text style={styles.codeText} accessibilityLabel={`كود الدعوة: ${code}`}>
            {code ?? '—'}
          </Text>
        )}
      </View>

      {/* Share CTA */}
      <TouchableOpacity
        style={[styles.shareButton, (!code || codeLoading) && styles.shareButtonDisabled]}
        onPress={handleShare}
        disabled={!code || codeLoading}
        accessibilityRole="button"
        accessibilityLabel="شارك رابط الدعوة"
      >
        <Text style={styles.shareButtonText}>شارك رابط الدعوة 📤</Text>
      </TouchableOpacity>

      {/* Rewards Summary */}
      <View style={styles.rewardsSummary}>
        <Text style={styles.rewardsTitle}>مكافآتك</Text>
        {rewardsLoading ? (
          <ActivityIndicator size="small" color={colors.terracottaGold} />
        ) : (
          <Text style={styles.rewardsTotal}>{totalEarned.toFixed(2)} ج.م مكسوبة</Text>
        )}
      </View>

      {/* Rewards History */}
      {rewards.length > 0 && (
        <View style={styles.rewardsList}>
          {rewards.map((reward) => (
            <View key={reward.id} style={styles.rewardRow}>
              <Text style={styles.rewardIcon}>🎁</Text>
              <Text style={styles.rewardAmount}>{reward.amountEGP.toFixed(2)} ج.م</Text>
              <Text style={styles.rewardDate}>
                {new Date(reward.creditedAt).toLocaleDateString('ar-EG', {
                  day: 'numeric',
                  month: 'long',
                })}
              </Text>
            </View>
          ))}
        </View>
      )}

      {rewards.length === 0 && !rewardsLoading && (
        <Text style={styles.emptyRewards}>
          ما كسبتش مكافآت لحد دلوقتي — ابدأ ادعو صحابك! 💪
        </Text>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    paddingBottom: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 48,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  backButton: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backArrow: {
    fontSize: 24,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    textAlign: 'center',
    marginEnd: 48,
  },
  heroCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    backgroundColor: colors.surfaceVariant,
    borderRadius: 16,
    padding: spacing.lg,
    alignItems: 'center',
  },
  heroIcon: {
    fontSize: 48,
    marginBottom: spacing.sm,
  },
  heroTitle: {
    fontSize: 20,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  heroSubtitle: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  codeCard: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.terracottaGold,
    borderStyle: 'dashed',
  },
  codeLabel: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  codeText: {
    fontSize: 32,
    fontFamily: 'Tajawal-Bold',
    color: colors.terracottaGold,
    letterSpacing: 4,
  },
  loader: {
    marginVertical: spacing.sm,
  },
  shareButton: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    backgroundColor: colors.terracottaGold,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    minHeight: 56,
  },
  shareButtonDisabled: {
    opacity: 0.5,
  },
  shareButtonText: {
    fontSize: 18,
    fontFamily: 'Tajawal-Bold',
    color: '#fff',
  },
  rewardsSummary: {
    marginHorizontal: spacing.md,
    marginTop: spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rewardsTitle: {
    fontSize: 18,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
  },
  rewardsTotal: {
    fontSize: 16,
    fontFamily: 'Tajawal-Bold',
    color: colors.terracottaGold,
  },
  rewardsList: {
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: spacing.sm,
    marginBottom: spacing.xs,
    gap: spacing.sm,
  },
  rewardIcon: {
    fontSize: 20,
  },
  rewardAmount: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
  },
  rewardDate: {
    fontSize: 13,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
  },
  emptyRewards: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    textAlign: 'center',
  },
})
