/**
 * Voice Order Screen — Story 12.3: Arabic Voice Ordering
 *
 * AC1: Mic permission gate with Arabic explainer modal.
 * AC2: Post-recognition confirmation screen — items only added to cart after tap.
 * AC3: Low-confidence fallback routes to text search with prefilled query.
 *
 * Privacy (NFR-02.7): Raw audio never stored; transcript NOT logged.
 * Accessibility: TalkBack labels in Arabic, tap targets ≥ 48dp.
 */
import React, { useCallback, useEffect, useState } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Modal,
  Platform,
  ToastAndroid,
  Alert,
  Animated,
} from 'react-native'
import { useRouter } from 'expo-router'
import { usePostHog } from 'posthog-react-native'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { CartBadge } from '../../components/CartBadge'
import { useCartStore } from '../../stores/cart.store'
import { useLocationStore } from '../../stores/location.store'
import { useVoiceOrder } from '../../hooks/useVoiceOrder'
import type { VoiceParsedItem, VoiceProductCandidate } from '@hamama/shared-types'

// ─── Constants ─────────────────────────────────────────────────────────────────

const MIC_BUTTON_SIZE = 80
const CONFIDENCE_HIGH = 0.75
const CONFIDENCE_MED = 0.55

// ─── Analytics (privacy-safe — no transcript, no PII beyond ids) ───────────────

type PostHogLike = { capture: (event: string, props?: Record<string, unknown>) => void } | null

function trackVoiceEvent(
  posthog: PostHogLike,
  event: string,
  customerId: string | null,
  neighborhoodId: string | null,
  extra?: Record<string, number | string | null>,
) {
  if (!posthog) return
  posthog.capture(event, {
    customerId,
    neighborhoodId,
    ...(extra ?? {}),
    // transcript and raw audio are explicitly excluded (NFR-02.7)
  })
}

// ─── Confidence chip ──────────────────────────────────────────────────────────

function ConfidenceChip({ confidence }: { confidence: number }) {
  const isHigh = confidence >= CONFIDENCE_HIGH
  const isMed = confidence >= CONFIDENCE_MED
  const label = isHigh ? 'مؤكد' : isMed ? 'محتمل' : 'غير مؤكد'
  const chipStyle = isHigh
    ? styles.chipHigh
    : isMed
    ? styles.chipMed
    : styles.chipLow

  return (
    <View style={[styles.chip, chipStyle]}>
      <Text style={styles.chipText}>{label}</Text>
    </View>
  )
}

// ─── Parsed item row ──────────────────────────────────────────────────────────

interface ParsedItemRowProps {
  item: VoiceParsedItem
  selectedCandidateId: string
  quantity: number
  onCandidateChange: (productId: string) => void
  onQuantityChange: (delta: number) => void
}

function ParsedItemRow({
  item,
  selectedCandidateId,
  quantity,
  onCandidateChange,
  onQuantityChange,
}: ParsedItemRowProps) {
  const selectedCandidate =
    item.productCandidates.find((c) => c.id === selectedCandidateId) ??
    item.productCandidates[0]!

  const [showDropdown, setShowDropdown] = useState(false)

  return (
    <View style={styles.itemRow} accessible accessibilityLabel={`منتج ${selectedCandidate.name}`}>
      {/* Product name + candidate dropdown */}
      <View style={styles.itemTop}>
        <TouchableOpacity
          style={styles.candidateButton}
          onPress={() => setShowDropdown((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={`اختار منتج: ${selectedCandidate.name}`}
        >
          <Text style={styles.itemName} numberOfLines={1}>
            {selectedCandidate.name}
          </Text>
          {item.productCandidates.length > 1 && (
            <Text style={styles.dropdownArrow}>▾</Text>
          )}
        </TouchableOpacity>
        <ConfidenceChip confidence={item.confidence} />
      </View>

      {/* Price */}
      <Text style={styles.itemPrice}>
        {selectedCandidate.price.toFixed(2)} ج.م · {selectedCandidate.merchantName}
      </Text>

      {/* Quantity stepper */}
      <View style={styles.stepperRow} accessibilityLabel={`الكمية ${quantity}`}>
        <TouchableOpacity
          style={styles.stepperBtn}
          onPress={() => onQuantityChange(-1)}
          accessibilityRole="button"
          accessibilityLabel="تقليل الكمية"
        >
          <Text style={styles.stepperBtnText}>−</Text>
        </TouchableOpacity>
        <Text style={styles.stepperCount}>{quantity}</Text>
        <TouchableOpacity
          style={styles.stepperBtn}
          onPress={() => onQuantityChange(1)}
          accessibilityRole="button"
          accessibilityLabel="زيادة الكمية"
        >
          <Text style={styles.stepperBtnText}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Candidate dropdown */}
      {showDropdown && item.productCandidates.length > 1 && (
        <View style={styles.dropdown}>
          {item.productCandidates.map((c: VoiceProductCandidate) => (
            <TouchableOpacity
              key={c.id}
              style={[
                styles.dropdownItem,
                c.id === selectedCandidateId && styles.dropdownItemSelected,
              ]}
              onPress={() => {
                onCandidateChange(c.id)
                setShowDropdown(false)
              }}
              accessibilityRole="menuitem"
              accessibilityLabel={c.name}
            >
              <Text style={styles.dropdownItemText}>{c.name}</Text>
              <Text style={styles.dropdownItemPrice}>{c.price.toFixed(2)} ج.م</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  )
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

interface ConfirmRowState {
  selectedCandidateId: string
  quantity: number
}

export default function VoiceOrderScreen() {
  const router = useRouter()
  const posthog = usePostHog()
  const addItem = useCartStore((s) => s.addItem)
  const neighborhoodId = useLocationStore((s) => s.neighborhoodId)

  // Permission explainer modal
  const [showPermissionModal, setShowPermissionModal] = useState(false)
  const [pendingStart, setPendingStart] = useState(false)

  // Per-row editable state (quantity + selected candidate)
  const [rowStates, setRowStates] = useState<Record<string, ConfirmRowState>>({})

  // Pulsing animation for mic button
  const pulseAnim = React.useRef(new Animated.Value(1)).current

  const {
    status,
    liveTranscript,
    parseResult,
    startListening,
    cancelListening,
    reset,
    errorMessageAr,
  } = useVoiceOrder({
    onPermissionDenied: () => {
      const msg = 'محتاجين إذن المايك'
      if (Platform.OS === 'android') {
        ToastAndroid.show(msg, ToastAndroid.LONG)
      } else {
        Alert.alert('', msg)
      }
    },
  })

  // ─── Pulsing animation ────────────────────────────────────────────────────

  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null
    if (status === 'listening') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.18, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ]),
      )
      loop.start()
    } else {
      pulseAnim.setValue(1)
    }
    return () => { loop?.stop() }
  }, [status, pulseAnim])

  // ─── Initialise row states when parseResult arrives ────────────────────────

  useEffect(() => {
    if (!parseResult || parseResult.mode !== 'parsed') return

    // Analytics — voice_parsed
    const auth = getAuth()
    const uid = auth.currentUser?.uid ?? null

    trackVoiceEvent(posthog, 'voice_parsed', uid, neighborhoodId ?? null, {
      itemCount: parseResult.items.length,
      mode: parseResult.mode,
    })

    const initial: Record<string, ConfirmRowState> = {}
    for (const item of parseResult.items) {
      const key = item.rawText
      initial[key] = {
        selectedCandidateId: item.productCandidates[0]!.id,
        quantity: item.quantity,
      }
    }
    setRowStates(initial)
  }, [parseResult, neighborhoodId, posthog])

  // ─── Low-confidence routing ────────────────────────────────────────────────

  useEffect(() => {
    if (!parseResult || parseResult.mode !== 'low_confidence') return

    const uid = getAuth().currentUser?.uid ?? null
    trackVoiceEvent(posthog, 'voice_low_confidence', uid, neighborhoodId ?? null, {
      itemCount: parseResult.items.length,
      mode: parseResult.mode,
    })

    // Route to search with prefilled query and banner
    const q = parseResult.fallbackQuery ?? ''
    router.replace(`/(home)/search?q=${encodeURIComponent(q)}&voiceFallback=1` as never)
  }, [parseResult, neighborhoodId, posthog, router])

  // ─── Permission modal — first time tap ────────────────────────────────────

  const handleMicTap = useCallback(() => {
    const uid = getAuth().currentUser?.uid ?? null
    trackVoiceEvent(posthog, 'voice_capture_started', uid, neighborhoodId ?? null)

    setShowPermissionModal(true)
    setPendingStart(true)
  }, [neighborhoodId, posthog])

  const handlePermissionAccept = useCallback(async () => {
    setShowPermissionModal(false)
    if (pendingStart) {
      setPendingStart(false)
      await startListening()
    }
  }, [pendingStart, startListening])

  const handlePermissionDecline = useCallback(() => {
    setShowPermissionModal(false)
    setPendingStart(false)
    const msg = 'محتاجين إذن المايك'
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.LONG)
    } else {
      Alert.alert('', msg)
    }
  }, [])

  // ─── Cart confirm ─────────────────────────────────────────────────────────

  const handleConfirm = useCallback(() => {
    if (!parseResult || parseResult.mode !== 'parsed') return

    let addedCount = 0
    for (const item of parseResult.items) {
      const state = rowStates[item.rawText]
      if (!state) continue
      const candidate =
        item.productCandidates.find((c) => c.id === state.selectedCandidateId) ??
        item.productCandidates[0]

      if (!candidate) continue

      const success = addItem({
        id: `${candidate.id}-${Date.now()}`,
        productId: candidate.id,
        merchantId: candidate.merchantId,
        quantity: state.quantity,
        unitPrice: candidate.price,
        productName: candidate.name,
        merchantName: candidate.merchantName,
      })

      if (success) addedCount++
    }

    const uid = getAuth().currentUser?.uid ?? null
    trackVoiceEvent(posthog, 'voice_confirmed', uid, neighborhoodId ?? null, {
      itemCount: addedCount,
    })

    if (addedCount === 0) {
      const msg = 'السلة ممكن تشيل منتجات من ٣ محلات بس'
      if (Platform.OS === 'android') {
        ToastAndroid.show(msg, ToastAndroid.SHORT)
      } else {
        Alert.alert('', msg)
      }
    }

    router.back()
  }, [parseResult, rowStates, addItem, neighborhoodId, posthog, router])

  // ─── Row helpers ──────────────────────────────────────────────────────────

  const handleCandidateChange = useCallback((rawText: string, productId: string) => {
    setRowStates((prev) => ({
      ...prev,
      [rawText]: { ...(prev[rawText] ?? { quantity: 1, selectedCandidateId: productId }), selectedCandidateId: productId },
    }))
  }, [])

  const handleQuantityChange = useCallback((rawText: string, delta: number) => {
    setRowStates((prev) => {
      const current = prev[rawText] ?? { quantity: 1, selectedCandidateId: '' }
      const newQty = Math.max(1, current.quantity + delta)
      return { ...prev, [rawText]: { ...current, quantity: newQty } }
    })
  }, [])

  // ─── Render helpers ───────────────────────────────────────────────────────

  const isListening = status === 'listening'
  const isParsing = status === 'parsing'
  const isIdle = status === 'idle' || status === 'requesting_permission'
  const isDone = status === 'done' && parseResult?.mode === 'parsed'

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => { cancelListening(); router.back() }}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="رجوع"
        >
          <Text style={styles.backBtnText}>→</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>اطلب بصوتك</Text>
        <CartBadge />
      </View>

      {/* Main content */}
      {isDone && parseResult ? (
        // ── Confirmation list ────────────────────────────────────────────────
        <>
          <FlatList
            data={parseResult.items}
            keyExtractor={(item) => item.rawText}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => {
              const state = rowStates[item.rawText] ?? {
                selectedCandidateId: item.productCandidates[0]?.id ?? '',
                quantity: item.quantity,
              }
              return (
                <ParsedItemRow
                  item={item}
                  selectedCandidateId={state.selectedCandidateId}
                  quantity={state.quantity}
                  onCandidateChange={(id) => handleCandidateChange(item.rawText, id)}
                  onQuantityChange={(delta) => handleQuantityChange(item.rawText, delta)}
                />
              )
            }}
          />
          {/* Retry link */}
          <TouchableOpacity
            style={styles.retryLink}
            onPress={reset}
            accessibilityRole="button"
            accessibilityLabel="جرب تاني"
          >
            <Text style={styles.retryLinkText}>جرب تاني ↩</Text>
          </TouchableOpacity>

          {/* Confirm CTA */}
          <TouchableOpacity
            style={styles.confirmBtn}
            onPress={handleConfirm}
            accessibilityRole="button"
            accessibilityLabel="أضف للعربية"
          >
            <Text style={styles.confirmBtnText}>أضف للعربية</Text>
          </TouchableOpacity>
        </>
      ) : (
        // ── Mic capture UI ───────────────────────────────────────────────────
        <View style={styles.captureArea}>
          {/* Live transcript */}
          <Text
            style={styles.transcriptLine}
            accessibilityLabel={liveTranscript || 'بسمعك دلوقتي...'}
            numberOfLines={3}
          >
            {isListening ? (liveTranscript || 'بسمعك دلوقتي...') : ''}
            {isParsing ? 'جاري التحليل...' : ''}
            {isIdle && !errorMessageAr ? 'اضغط المايك وقول طلبك' : ''}
            {errorMessageAr ?? ''}
          </Text>

          {/* Mic button */}
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <TouchableOpacity
              style={[styles.micBtn, isListening && styles.micBtnActive]}
              onPress={isListening ? cancelListening : handleMicTap}
              disabled={isParsing}
              accessibilityRole="button"
              accessibilityLabel={isListening ? 'إيقاف التسجيل' : 'ابدأ التسجيل الصوتي'}
            >
              <Text style={styles.micIcon}>{isListening ? '■' : '🎤'}</Text>
            </TouchableOpacity>
          </Animated.View>

          {/* Hint text */}
          {isIdle && !errorMessageAr && (
            <Text style={styles.hintText}>
              مثال: &quot;عايز كيلو طماطم واتنين علبة جبن&quot;
            </Text>
          )}

          {/* Error retry */}
          {errorMessageAr && (
            <TouchableOpacity
              style={styles.retryLink}
              onPress={reset}
              accessibilityRole="button"
              accessibilityLabel="حاول تاني"
            >
              <Text style={styles.retryLinkText}>حاول تاني ↩</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Permission explainer modal — AC1 */}
      <Modal
        visible={showPermissionModal}
        transparent
        animationType="fade"
        onRequestClose={handlePermissionDecline}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>🎤 اسمحلنا نسمعك</Text>
            <Text style={styles.modalBody}>
              اسمحلنا نسمعك علشان نفهم طلبك.{'\n'}
              صوتك مش بيتحفظ — بنبعت النص بس.
            </Text>
            <TouchableOpacity
              style={styles.modalAcceptBtn}
              onPress={handlePermissionAccept}
              accessibilityRole="button"
              accessibilityLabel="موافق"
            >
              <Text style={styles.modalAcceptText}>موافق</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalDeclineBtn}
              onPress={handlePermissionDecline}
              accessibilityRole="button"
              accessibilityLabel="مش دلوقتي"
            >
              <Text style={styles.modalDeclineText}>مش دلوقتي</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: 16,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    fontFamily: 'Tajawal-Bold',
  },
  backBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnText: {
    fontSize: 22,
    color: colors.primary,
    transform: [{ scaleX: -1 }],
  },
  // ── Capture area ──────────────────────────────────────────────────────────
  captureArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  transcriptLine: {
    fontSize: 18,
    color: colors.textPrimary,
    textAlign: 'center',
    fontFamily: 'Tajawal-Regular',
    minHeight: 72,
    lineHeight: 28,
  },
  micBtn: {
    width: MIC_BUTTON_SIZE,
    height: MIC_BUTTON_SIZE,
    borderRadius: MIC_BUTTON_SIZE / 2,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  micBtnActive: {
    backgroundColor: colors.error,
  },
  micIcon: {
    fontSize: 30,
  },
  hintText: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    fontFamily: 'Tajawal-Regular',
  },
  // ── Confirmation list ─────────────────────────────────────────────────────
  listContent: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  itemRow: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  candidateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minHeight: 48,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    fontFamily: 'Tajawal-Bold',
    flex: 1,
  },
  dropdownArrow: {
    fontSize: 14,
    color: colors.textSecondary,
    marginStart: spacing.xs,
  },
  itemPrice: {
    fontSize: 13,
    color: colors.textSecondary,
    fontFamily: 'Tajawal-Regular',
    marginBottom: spacing.sm,
  },
  // Confidence chip
  chip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 99,
    marginStart: spacing.sm,
  },
  chipHigh: { backgroundColor: '#d4edda' },
  chipMed: { backgroundColor: '#fff3cd' },
  chipLow: { backgroundColor: '#f8d7da' },
  chipText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  // Quantity stepper
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepperBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
  },
  stepperCount: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    minWidth: 28,
    textAlign: 'center',
  },
  // Dropdown
  dropdown: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 48,
  },
  dropdownItemSelected: {
    backgroundColor: colors.primaryLight ?? '#e8f5e9',
  },
  dropdownItemText: {
    fontSize: 14,
    color: colors.textPrimary,
    fontFamily: 'Tajawal-Regular',
    flex: 1,
  },
  dropdownItemPrice: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  // Retry link
  retryLink: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
    minHeight: 48,
    justifyContent: 'center',
  },
  retryLinkText: {
    fontSize: 14,
    color: colors.primary,
    fontFamily: 'Tajawal-Regular',
  },
  // Confirm button
  confirmBtn: {
    margin: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    minHeight: 56,
  },
  confirmBtnText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
    fontFamily: 'Tajawal-Bold',
  },
  // ── Permission modal ──────────────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.lg,
    width: '100%',
    maxWidth: 360,
    gap: spacing.md,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    fontFamily: 'Tajawal-Bold',
    textAlign: 'center',
  },
  modalBody: {
    fontSize: 15,
    color: colors.textSecondary,
    fontFamily: 'Tajawal-Regular',
    textAlign: 'center',
    lineHeight: 22,
  },
  modalAcceptBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    minHeight: 50,
  },
  modalAcceptText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'Tajawal-Bold',
  },
  modalDeclineBtn: {
    paddingVertical: 12,
    alignItems: 'center',
    minHeight: 48,
  },
  modalDeclineText: {
    fontSize: 15,
    color: colors.textSecondary,
    fontFamily: 'Tajawal-Regular',
  },
})
