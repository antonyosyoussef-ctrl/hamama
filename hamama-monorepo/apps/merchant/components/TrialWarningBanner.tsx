/**
 * TrialWarningBanner — Story 8.4: 7-Day Trial Expiry Alert & Subscription Gate
 *
 * AC1: Yellow banner when daysRemaining ≤ 3.
 * AC2: Red banner + once-per-day modal when daysRemaining ≤ 1.
 *
 * The once-per-day modal persists the last-shown date in AsyncStorage under
 * the key `@hamama:trial_red_modal_last_shown`. Subscription status is always
 * authoritative from the backend; local storage only throttles the modal.
 *
 * NFR-05.1: All UI strings in Arabic (ar-EG).
 * NFR-05.3: Touch targets ≥ 48dp.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Pressable,
} from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'

const LAST_SHOWN_KEY = '@hamama:trial_red_modal_last_shown'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function todayDateString(): string {
  return new Date().toISOString().slice(0, 10) // YYYY-MM-DD
}

async function shouldShowRedModal(): Promise<boolean> {
  try {
    const stored = await AsyncStorage.getItem(LAST_SHOWN_KEY)
    return stored !== todayDateString()
  } catch {
    return true // fail-open: show modal
  }
}

async function markRedModalShownToday(): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_SHOWN_KEY, todayDateString())
  } catch {
    // non-critical
  }
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TrialWarningBannerProps {
  /** 'none' | 'yellow' | 'red' from MerchantSubscriptionResponse */
  warningState: 'none' | 'yellow' | 'red'
  /** How many days remain (shown inside the banner text) */
  daysRemaining: number | null
}

// ─── Once-per-day red modal ───────────────────────────────────────────────────

interface RedModalProps {
  visible: boolean
  daysRemaining: number | null
  onSubscribe: () => void
  onDismiss: () => void
}

function RedExpiryModal({ visible, daysRemaining, onSubscribe, onDismiss }: RedModalProps) {
  const dayLabel = daysRemaining === 1 ? 'يوم واحد' : 'آخر يوم'

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <Pressable style={styles.modalOverlay} onPress={onDismiss}>
        <Pressable style={styles.modalCard} onPress={() => undefined}>
          <Text style={styles.modalTitle}>⚠️ تجربتك المجانية بتخلص!</Text>
          <Text style={styles.modalBody}>
            {`باقي ${dayLabel} على التجربة المجانية — اشترك دلوقتي عشان متوقفش عن استقبال الأوردرات.`}
          </Text>
          <TouchableOpacity
            style={styles.modalCta}
            onPress={onSubscribe}
            accessibilityRole="button"
            accessibilityLabel="اشترك دلوقتي"
          >
            <Text style={styles.modalCtaText}>اشترك دلوقتي</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.modalDismiss}
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel="مش دلوقتي"
          >
            <Text style={styles.modalDismissText}>مش دلوقتي</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

// ─── Banner ───────────────────────────────────────────────────────────────────

export function TrialWarningBanner({ warningState, daysRemaining }: TrialWarningBannerProps) {
  const router = useRouter()
  const [modalVisible, setModalVisible] = useState(false)
  const checkedRef = useRef(false)

  // Show once-per-day red modal on first render when state is 'red'
  useEffect(() => {
    if (warningState !== 'red' || checkedRef.current) return
    checkedRef.current = true

    void shouldShowRedModal().then((show) => {
      if (show) {
        setModalVisible(true)
        void markRedModalShownToday()
      }
    })
  }, [warningState])

  const handleSubscribe = useCallback(() => {
    setModalVisible(false)
    router.push('/(home)/subscription')
  }, [router])

  if (warningState === 'none') return null

  const isRed = warningState === 'red'
  const bannerBg = isRed ? '#C0392B' : '#E67E22'
  const daysText = daysRemaining !== null && daysRemaining > 0
    ? daysRemaining === 1 ? 'يوم واحد' : `${daysRemaining} أيام`
    : 'آخر يوم'

  const bannerMessage = `باقي ${daysText} على التجربة المجانية — اشترك عشان متوقفش`

  return (
    <>
      <TouchableOpacity
        style={[styles.banner, { backgroundColor: bannerBg }]}
        onPress={handleSubscribe}
        accessibilityRole="button"
        accessibilityLabel={bannerMessage}
      >
        <Text style={styles.bannerText}>{bannerMessage}</Text>
        <Text style={styles.bannerArrow}>‹</Text>
      </TouchableOpacity>

      <RedExpiryModal
        visible={modalVisible}
        daysRemaining={daysRemaining}
        onSubscribe={handleSubscribe}
        onDismiss={() => setModalVisible(false)}
      />
    </>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 48,
  },
  bannerText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  bannerArrow: {
    color: '#FFFFFF',
    fontSize: 18,
    marginStart: spacing.sm,
    transform: [{ scaleX: -1 }],
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.lg,
    width: '100%',
    maxWidth: 400,
    gap: spacing.md,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#C0392B',
    textAlign: 'center',
  },
  modalBody: {
    fontSize: 15,
    color: colors.text,
    textAlign: 'center',
    lineHeight: 22,
  },
  modalCta: {
    backgroundColor: '#C0392B',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    minHeight: 48,
  },
  modalCtaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  modalDismiss: {
    alignItems: 'center',
    paddingVertical: 12,
    minHeight: 48,
  },
  modalDismissText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
})
