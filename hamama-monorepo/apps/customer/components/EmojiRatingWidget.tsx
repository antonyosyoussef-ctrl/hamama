/**
 * EmojiRatingWidget — Story 7.2: One-Tap Emoji Rating Flow
 *
 * Bottom sheet shown automatically after a delivery is completed.
 * The customer taps one emoji (1–5) to submit; the sheet dismisses immediately
 * with a brief thank-you animation.
 *
 * AC1: Automatic bottom sheet with five emoji options.
 * AC2: One-tap submit → POST /api/v1/orders/:id/rate → thank-you animation → dismiss.
 * AC3: Dismiss without rating — never shows again for the same order.
 * AC5: Optional free-text review behind secondary affordance only.
 *
 * Design guardrails:
 *   - Large tap targets (min 56×56 dp).
 *   - Arabic labels for accessibility.
 *   - Haptics via Expo Haptics if available.
 *   - Reduced-motion fallback: no Animated scale when accessibilityReduceMotion is true.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  AccessibilityInfo,
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import type { EmojiRatingValue } from '@hamama/shared-types'
import { EMOJI_RATING_MAP, EMOJI_RATING_LABEL_AR } from '@hamama/shared-types'

// ── Colour aliases (Hamama Design System) ────────────────────────────────────
const TERRACOTTA_GOLD = '#C17D3C'
const SURFACE = '#FFF3E0'
const SURFACE_OVERLAY = 'rgba(0,0,0,0.55)'
const TEXT_PRIMARY = '#2C1810'
const TEXT_SECONDARY = '#6B4C35'
const SUCCESS_GREEN = '#3A7C52'
const BORDER = '#E8D5B7'
const DISABLED = '#F0E6D3'
const TEXT_DISABLED = '#B5957A'

// ── Constants ─────────────────────────────────────────────────────────────────
const EMOJI_VALUES: EmojiRatingValue[] = [1, 2, 3, 4, 5]
/** Duration of the thank-you state before auto-dismiss (ms) */
const THANKYOU_DURATION_MS = 1800

export interface EmojiRatingWidgetProps {
  /** UUID of the order to rate */
  orderId: string
  /** Whether the sheet is currently visible */
  visible: boolean
  /** Called when the user taps an emoji and rating succeeds */
  onSubmit: (orderId: string, value: EmojiRatingValue, review?: string) => Promise<void>
  /** Called when the sheet is dismissed (without rating OR after submit) */
  onDismiss: () => void
  /** Set to true while the submit request is in-flight (disables taps) */
  isSubmitting?: boolean
  /** If truthy, shows an error message inside the sheet */
  submitError?: string | null
}

/**
 * Bottom-sheet overlay with five emoji tap targets.
 * Renders inside a Modal so it floats above any screen.
 */
export function EmojiRatingWidget({
  orderId,
  visible,
  onSubmit,
  onDismiss,
  isSubmitting = false,
  submitError = null,
}: EmojiRatingWidgetProps) {
  const [selected, setSelected] = useState<EmojiRatingValue | null>(null)
  const [reviewText, setReviewText] = useState('')
  const [showReview, setShowReview] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [reduceMotion, setReduceMotion] = useState(false)

  // Scale animation per emoji button
  const scales = useRef(
    EMOJI_VALUES.reduce<Record<number, Animated.Value>>((acc, v) => {
      acc[v] = new Animated.Value(1)
      return acc
    }, {}),
  ).current

  // Check system reduced-motion preference once on mount
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => setReduceMotion(enabled))
  }, [])

  // Reset internal state when sheet re-opens for a new order
  useEffect(() => {
    if (visible) {
      setSelected(null)
      setReviewText('')
      setShowReview(false)
      setSubmitted(false)
    }
  }, [visible, orderId])

  // ── Haptics (optional — gracefully absent on devices without the module) ────
  const triggerHaptic = useCallback(() => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const Haptics = require('expo-haptics') as typeof import('expo-haptics')
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    } catch {
      // expo-haptics not available — silent no-op
    }
  }, [])

  const handleEmojiPress = useCallback(
    async (value: EmojiRatingValue) => {
      if (isSubmitting || submitted) return
      setSelected(value)
      triggerHaptic()

      // Bounce animation (skip when reduceMotion)
      if (!reduceMotion) {
        Animated.sequence([
          Animated.timing(scales[value], { toValue: 1.35, duration: 120, useNativeDriver: true }),
          Animated.timing(scales[value], { toValue: 1, duration: 120, useNativeDriver: true }),
        ]).start()
      }

      // Submit immediately — core one-tap flow (AC2)
      try {
        await onSubmit(orderId, value, reviewText.trim() || undefined)
        setSubmitted(true)
        // Auto-dismiss after brief thank-you
        setTimeout(() => {
          onDismiss()
        }, THANKYOU_DURATION_MS)
      } catch {
        // Error is surfaced via `submitError` prop — stay open for retry
        setSelected(null)
      }
    },
    [isSubmitting, submitted, triggerHaptic, reduceMotion, scales, onSubmit, orderId, reviewText, onDismiss],
  )

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <Pressable style={styles.overlay} onPress={onDismiss} accessibilityLabel="إغلاق" />

      <View style={styles.sheet} accessibilityViewIsModal>
        {submitted ? (
          // ── Thank-you state (AC2) ────────────────────────────────────────
          <View style={styles.thankYouContainer}>
            <Text style={styles.thankYouEmoji}>🎉</Text>
            <Text style={styles.thankYouText}>شكراً على تقييمك!</Text>
          </View>
        ) : (
          <>
            {/* Header */}
            <Text style={styles.title} accessibilityRole="header">
              كيف كانت توصيلتك؟
            </Text>

            {/* Emoji row */}
            <View style={styles.emojiRow} accessibilityRole="radiogroup">
              {EMOJI_VALUES.map((value) => {
                const isSelected = selected === value
                return (
                  <Animated.View
                    key={value}
                    style={[
                      styles.emojiButtonWrapper,
                      { transform: [{ scale: scales[value] }] },
                    ]}
                  >
                    <TouchableOpacity
                      style={[
                        styles.emojiButton,
                        isSelected && styles.emojiButtonSelected,
                        isSubmitting && styles.emojiButtonDisabled,
                      ]}
                      onPress={() => handleEmojiPress(value)}
                      disabled={isSubmitting || submitted}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected, disabled: isSubmitting }}
                      accessibilityLabel={EMOJI_RATING_LABEL_AR[value]}
                      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                    >
                      <Text style={styles.emojiChar}>{EMOJI_RATING_MAP[value]}</Text>
                    </TouchableOpacity>
                    <Text style={styles.emojiLabel}>{EMOJI_RATING_LABEL_AR[value]}</Text>
                  </Animated.View>
                )
              })}
            </View>

            {/* Error message */}
            {submitError ? (
              <Text style={styles.errorText} accessibilityRole="alert">
                {submitError}
              </Text>
            ) : null}

            {/* Optional review — secondary affordance (AC5) */}
            {!showReview ? (
              <TouchableOpacity
                style={styles.reviewToggle}
                onPress={() => setShowReview(true)}
                accessibilityRole="button"
                accessibilityLabel="أضف تعليقاً اختيارياً"
              >
                <Text style={styles.reviewToggleText}>أضف تعليقاً (اختياري)</Text>
              </TouchableOpacity>
            ) : (
              <TextInput
                style={styles.reviewInput}
                value={reviewText}
                onChangeText={setReviewText}
                placeholder="اكتب تعليقك هنا..."
                placeholderTextColor={TEXT_DISABLED}
                multiline
                maxLength={500}
                textAlign="right"
                accessibilityLabel="مربع نص التعليق الاختياري"
                writingDirection="rtl"
              />
            )}

            {/* Dismiss link */}
            <TouchableOpacity
              style={styles.dismissButton}
              onPress={onDismiss}
              accessibilityRole="button"
              accessibilityLabel="تخطي التقييم"
            >
              <Text style={styles.dismissText}>تخطي</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </Modal>
  )
}

// ── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: SURFACE_OVERLAY,
  },
  sheet: {
    backgroundColor: SURFACE,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 36,
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: TEXT_PRIMARY,
    marginBottom: 20,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  emojiRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 16,
  },
  emojiButtonWrapper: {
    alignItems: 'center',
    flex: 1,
  },
  emojiButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  emojiButtonSelected: {
    borderColor: TERRACOTTA_GOLD,
    backgroundColor: '#FFF3E0',
  },
  emojiButtonDisabled: {
    backgroundColor: DISABLED,
    borderColor: BORDER,
  },
  emojiChar: {
    fontSize: 28,
  },
  emojiLabel: {
    marginTop: 4,
    fontSize: 10,
    color: TEXT_SECONDARY,
    textAlign: 'center',
  },
  errorText: {
    color: '#C0392B',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 8,
  },
  reviewToggle: {
    marginBottom: 12,
    paddingVertical: 6,
  },
  reviewToggleText: {
    fontSize: 13,
    color: TERRACOTTA_GOLD,
    textDecorationLine: 'underline',
  },
  reviewInput: {
    width: '100%',
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 8,
    padding: 10,
    minHeight: 72,
    color: TEXT_PRIMARY,
    fontSize: 14,
    marginBottom: 12,
    backgroundColor: '#FFFFFF',
    textAlignVertical: 'top',
  },
  dismissButton: {
    marginTop: 4,
    paddingVertical: 8,
  },
  dismissText: {
    fontSize: 13,
    color: TEXT_SECONDARY,
  },
  // ── Thank-you state ────────────────────────────────────────────────────────
  thankYouContainer: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  thankYouEmoji: {
    fontSize: 52,
    marginBottom: 12,
  },
  thankYouText: {
    fontSize: 20,
    fontWeight: '700',
    color: SUCCESS_GREEN,
    textAlign: 'center',
  },
})
