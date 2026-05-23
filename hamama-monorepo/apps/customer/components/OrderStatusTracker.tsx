/**
 * OrderStatusTracker — Story 4.5 AC1, AC2
 *
 * 4-step stepper component with RTL layout and Arabic labels.
 * Steps: بيتحضر → اتشال → في الطريق → وصل
 * Active step: Terracotta Gold (#C17D3C)
 * Cancelled state: Warm Red (#C0392B)
 * Step animation: 300ms easeInOut
 */
import React, { useEffect, useRef } from 'react'
import {
  View,
  Text,
  Animated,
  StyleSheet,
  I18nManager,
} from 'react-native'
import type { OrderStatus } from '@hamama/shared-types'

// ── Colours ──────────────────────────────────────────────────────────────────
const TERRACOTTA_GOLD = '#C17D3C'
const WARM_RED = '#C0392B'
const STEP_COMPLETE = '#4CAF50'
const STEP_INACTIVE = '#BDBDBD'
const TEXT_PRIMARY = '#1A1A1A'
const TEXT_SECONDARY = '#757575'
const SURFACE = '#FFFFFF'

// ── Step definitions ──────────────────────────────────────────────────────────
const STEPS = [
  { label: 'بيتحضر', a11y: 'الطلب يُحضَّر' },
  { label: 'اتشال',  a11y: 'تم استلامه من التاجر' },
  { label: 'في الطريق', a11y: 'في الطريق إليك' },
  { label: 'وصل',   a11y: 'وصل الطلب' },
]

/**
 * Map OrderStatus → 0-based active step index (−1 = unknown/pending)
 * Story 4.5 AC2.
 */
function statusToStepIndex(status: OrderStatus): number {
  switch (status) {
    case 'pending':
    case 'accepted':
    case 'preparing':
      return 0
    case 'ready':
      return 1
    case 'picked_up':
      return 2
    case 'delivered':
      return 3
    default:
      return 0
  }
}

function currentStatusLabel(status: OrderStatus): string {
  switch (status) {
    case 'pending':    return 'في الانتظار'
    case 'accepted':
    case 'preparing':  return 'جاري التحضير'
    case 'ready':      return 'جاهز للاستلام'
    case 'picked_up':  return 'في الطريق إليك'
    case 'delivered':  return 'وصل الطلب!'
    case 'cancelled':  return 'تم إلغاء الطلب'
    default:           return status
  }
}

// ── Props ─────────────────────────────────────────────────────────────────────
interface OrderStatusTrackerProps {
  status: OrderStatus
  etaMin: number
  etaMax: number
}

// ── Component ─────────────────────────────────────────────────────────────────
export function OrderStatusTracker({ status, etaMin, etaMax }: OrderStatusTrackerProps) {
  const isCancelled = status === 'cancelled'
  const activeIndex = statusToStepIndex(status)

  // Animated scale for the active step circle (300ms easeInOut)
  const pulseAnim = useRef(new Animated.Value(1)).current

  useEffect(() => {
    if (isCancelled) return
    Animated.sequence([
      Animated.timing(pulseAnim, {
        toValue: 1.15,
        duration: 300,
        useNativeDriver: true,
        easing: (t) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t, // easeInOut
      }),
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
        easing: (t) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
      }),
    ]).start()
  }, [status]) // re-trigger on every status change

  const statusA11y = currentStatusLabel(status)
  const etaText = `${etaMin}–${etaMax} دقيقة`

  // ── Cancelled state ─────────────────────────────────────────────────────────
  if (isCancelled) {
    return (
      <View
        style={styles.container}
        accessibilityLabel="تم إلغاء الطلب"
        accessibilityRole="alert"
      >
        <View style={[styles.cancelledBadge]}>
          <Text style={styles.cancelledIcon}>✕</Text>
          <Text style={styles.cancelledText}>تم إلغاء الطلب</Text>
        </View>
      </View>
    )
  }

  // ── Normal stepper ──────────────────────────────────────────────────────────
  return (
    <View
      style={styles.container}
      accessibilityLabel={`حالة الطلب: ${statusA11y}`}
      accessibilityRole="progressbar"
    >
      {/* Steps row — RTL: delivered on the right */}
      <View style={styles.stepsRow}>
        {STEPS.map((step, index) => {
          const isComplete = index < activeIndex
          const isActive = index === activeIndex

          const circleColor = isComplete
            ? STEP_COMPLETE
            : isActive
              ? TERRACOTTA_GOLD
              : STEP_INACTIVE

          const CircleWrapper = isActive ? Animated.View : View
          const animStyle = isActive ? { transform: [{ scale: pulseAnim }] } : undefined

          return (
            <React.Fragment key={step.label}>
              {/* Step bubble */}
              <View style={styles.stepColumn} accessible accessibilityLabel={step.a11y}>
                <CircleWrapper
                  style={[
                    styles.circle,
                    { backgroundColor: circleColor },
                    animStyle,
                  ]}
                >
                  {isComplete ? (
                    <Text style={styles.checkmark}>✓</Text>
                  ) : (
                    <Text style={styles.stepNumber}>{index + 1}</Text>
                  )}
                </CircleWrapper>
                <Text
                  style={[
                    styles.stepLabel,
                    isActive && styles.stepLabelActive,
                    isComplete && styles.stepLabelComplete,
                  ]}
                  numberOfLines={1}
                >
                  {step.label}
                </Text>
              </View>

              {/* Connector line (not after last step) */}
              {index < STEPS.length - 1 && (
                <View
                  style={[
                    styles.connector,
                    index < activeIndex && styles.connectorComplete,
                  ]}
                />
              )}
            </React.Fragment>
          )
        })}
      </View>

      {/* ETA range */}
      {status !== 'delivered' && (
        <Text style={styles.etaText} accessibilityLabel={`الوصول المتوقع ${etaText}`}>
          {etaText}
        </Text>
      )}
    </View>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    backgroundColor: SURFACE,
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    // Shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  stepsRow: {
    flexDirection: I18nManager.isRTL ? 'row' : 'row-reverse', // RTL: step 1 on right
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepColumn: {
    alignItems: 'center',
    flex: 1,
  },
  circle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    minWidth: 44,   // NFR-05.3: 44dp touch target
    minHeight: 44,
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  stepNumber: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  stepLabel: {
    fontSize: 11,
    fontFamily: 'Tajawal-Regular',
    color: TEXT_SECONDARY,
    textAlign: 'center',
  },
  stepLabelActive: {
    fontFamily: 'Tajawal-Bold',
    color: TERRACOTTA_GOLD,
  },
  stepLabelComplete: {
    color: STEP_COMPLETE,
    fontFamily: 'Tajawal-Medium',
  },
  connector: {
    height: 3,
    flex: 0.5,
    backgroundColor: STEP_INACTIVE,
    marginBottom: 22, // align with circle centre
    borderRadius: 2,
  },
  connectorComplete: {
    backgroundColor: STEP_COMPLETE,
  },
  etaText: {
    marginTop: 16,
    textAlign: 'center',
    fontFamily: 'Tajawal-Bold',
    fontSize: 15,
    color: TEXT_PRIMARY,
    letterSpacing: 0.3,
  },
  cancelledBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FDE8E8',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 8,
  },
  cancelledIcon: {
    fontSize: 18,
    color: WARM_RED,
    fontWeight: '700',
  },
  cancelledText: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 16,
    color: WARM_RED,
  },
})
