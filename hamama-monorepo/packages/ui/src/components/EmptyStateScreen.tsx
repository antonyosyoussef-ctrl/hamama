/**
 * EmptyStateScreen — Story 10.4
 *
 * Shared reusable empty state component for cross-app use.
 * Moved to @hamama/ui so both customer and merchant apps share the same component.
 *
 * Variants:
 *   no-shops            — no merchant shops in neighborhood (Story 3.3)
 *   no-results          — product search returned zero results (Story 3.4, 10.4 AC2)
 *   no-history          — customer has no order history / previous orders (Story 3.7, 10.4 AC1)
 *   merchant-no-earnings — merchant has no completed orders today (Story 10.4 AC3)
 *   offline             — fetch failed due to no internet connection (Story 10.4 AC4)
 *
 * AC6 (Accessibility):
 *   - Illustration emoji hidden from TalkBack via accessibilityElementsHidden
 *   - Container has accessibilityRole="alert" so screen reader announces the message
 *   - CTA/retry buttons carry Arabic accessibilityLabel matching their visible text
 */
import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { lightColors as colors } from '../theme/colors'
import { spacing } from '../theme/spacing'

// ─── Types ────────────────────────────────────────────────────────────────────

export type EmptyStateVariant =
  | 'no-shops'
  | 'no-results'
  | 'no-history'
  | 'merchant-no-earnings'
  | 'offline'

export interface EmptyStateScreenProps {
  variant: EmptyStateVariant
  /** Dynamic search query string — used by the no-results variant */
  query?: string
  /** Callback for the CTA / retry button */
  onAction?: () => void
  /** Optional testID override for test targeting */
  testID?: string
}

// ─── Variant config ───────────────────────────────────────────────────────────

interface VariantConfig {
  icon: string
  message: string
  /** Arabic CTA label, or null when no action is applicable */
  cta: string | null
}

const VARIANT_CONFIG: Record<EmptyStateVariant, VariantConfig> = {
  'no-shops': {
    icon: '🏪',
    message: 'محلاتك الحقيقية جاية قريباً',
    cta: 'بلّغني لما يفتح محلات',
  },
  'no-results': {
    icon: '🔍',
    message: '', // Dynamic — built from query prop
    cta: 'مسح البحث',
  },
  'no-history': {
    icon: '📦',
    message: 'لسه ماطلبتش حاجة - اطلب دلوقتي!',
    cta: 'تسوق الآن',
  },
  'merchant-no-earnings': {
    icon: '📊',
    message: 'مفيش أوردرات النهارده لسه - استنى الطلبات!',
    cta: null,
  },
  'offline': {
    icon: '📡',
    message: 'مفيش إنترنت - تحقق من الاتصال',
    cta: 'حاول تاني',
  },
}

// ─── Component ────────────────────────────────────────────────────────────────

export function EmptyStateScreen({ variant, query, onAction, testID }: EmptyStateScreenProps) {
  const config = VARIANT_CONFIG[variant]

  const message =
    variant === 'no-results'
      ? query
        ? `مفيش نتايج لـ '${query}'`
        : 'مفيش نتايج — جرب كلمة تانية'
      : config.message

  return (
    <View
      style={styles.container}
      accessibilityRole="alert"
      testID={testID ?? 'empty-state-screen'}
    >
      {/* Illustration — hidden from TalkBack; message conveys context (AC6) */}
      <Text
        style={styles.icon}
        accessibilityElementsHidden
        importantForAccessibility="no"
        aria-hidden
      >
        {config.icon}
      </Text>

      <Text style={styles.message} testID="empty-state-message">
        {message}
      </Text>

      {config.cta !== null && onAction && (
        <TouchableOpacity
          style={styles.button}
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={config.cta}
          testID="empty-state-cta"
        >
          <Text style={styles.buttonText}>{config.cta}</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
  },
  icon: {
    fontSize: 64,
    marginBottom: spacing.lg,
  },
  message: {
    fontSize: 18,
    fontFamily: 'Tajawal_500Medium',
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 28,
    marginBottom: spacing.lg,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: colors.onPrimary,
  },
})
