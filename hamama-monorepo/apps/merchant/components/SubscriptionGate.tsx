/**
 * SubscriptionGate — Story 8.4: 7-Day Trial Expiry Alert & Subscription Gate
 *
 * AC3: Full-screen paywall shown when trial/subscription is expired.
 *      No order content is visible while gated.
 * AC4: "تواصل معنا" support link opens the configured support URL.
 * AC5: "تحديث" button refreshes subscription status; gate lifts immediately
 *      if admin has activated a subscription or payment succeeded.
 *
 * NFR-05.1: All UI strings in Arabic (ar-EG).
 * NFR-05.3: Touch targets ≥ 48dp.
 */
import React, { useCallback } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Linking,
  SafeAreaView,
  ScrollView,
} from 'react-native'
import { useRouter } from 'expo-router'
import * as Sentry from '@sentry/react-native'
import { lightColors as colors, spacing } from '@hamama/ui'
import { SUBSCRIPTION_ROUTES } from '@hamama/shared-types'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SubscriptionGateProps {
  /** Reason for gating — determines the headline copy */
  gateReason: 'trial_expired' | 'subscription_expired' | null
  /** Called when user taps "تحديث" to re-check subscription status */
  onRefresh: () => void
  /** True while refresh is in flight */
  refreshing?: boolean
}

// ─── Component ────────────────────────────────────────────────────────────────

export function SubscriptionGate({ gateReason, onRefresh, refreshing = false }: SubscriptionGateProps) {
  const router = useRouter()

  const headline =
    gateReason === 'subscription_expired'
      ? 'اشتراكك انتهى'
      : 'انتهت التجربة المجانية'

  const body =
    gateReason === 'subscription_expired'
      ? 'اشتراكك انتهى — جدد اشتراكك دلوقتي عشان تكمل تستقبل الأوردرات.'
      : 'انتهت فترة التجربة المجانية — اشترك دلوقتي عشان تكمل تستقبل الأوردرات.'

  const handleSubscribe = useCallback(() => {
    router.push(SUBSCRIPTION_ROUTES.upgrade)
  }, [router])

  const handleSupport = useCallback(async () => {
    try {
      const url = SUBSCRIPTION_ROUTES.support
      const canOpen = await Linking.canOpenURL(url)
      if (canOpen) {
        await Linking.openURL(url)
      }
    } catch (err) {
      Sentry.captureException(err)
    }
  }, [])

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        alwaysBounceVertical={false}
      >
        {/* Icon */}
        <Text style={styles.icon}>🔒</Text>

        {/* Headline */}
        <Text style={styles.headline}>{headline}</Text>

        {/* Body */}
        <Text style={styles.body}>{body}</Text>

        {/* Subscribe CTA */}
        <TouchableOpacity
          style={styles.ctaButton}
          onPress={handleSubscribe}
          accessibilityRole="button"
          accessibilityLabel="اشترك دلوقتي"
        >
          <Text style={styles.ctaText}>اشترك دلوقتي</Text>
        </TouchableOpacity>

        {/* Refresh (AC5 — lift gate after payment/admin activation) */}
        <TouchableOpacity
          style={[styles.refreshButton, refreshing && styles.refreshButtonDisabled]}
          onPress={onRefresh}
          disabled={refreshing}
          accessibilityRole="button"
          accessibilityLabel="تحديث حالة الاشتراك"
        >
          <Text style={styles.refreshText}>
            {refreshing ? 'جاري التحديث...' : 'تحديث'}
          </Text>
        </TouchableOpacity>

        {/* Support link (AC4) */}
        <TouchableOpacity
          style={styles.supportLink}
          onPress={() => void handleSupport()}
          accessibilityRole="link"
          accessibilityLabel="تواصل معنا للمساعدة"
        >
          <Text style={styles.supportLinkText}>تواصل معنا</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  icon: {
    fontSize: 56,
    marginBottom: spacing.sm,
  },
  headline: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  body: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.sm,
  },
  ctaButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 14,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    minHeight: 48,
    width: '100%',
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  refreshButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    minHeight: 48,
    width: '100%',
  },
  refreshButtonDisabled: {
    opacity: 0.5,
  },
  refreshText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  supportLink: {
    paddingVertical: 12,
    minHeight: 48,
    alignItems: 'center',
  },
  supportLinkText: {
    color: colors.primary,
    fontSize: 14,
    textDecorationLine: 'underline',
  },
})
