/**
 * Group Cart Screen — Story 11.3: Group Order — Shared Cart with Friends
 *
 * AC1: Creator opens this screen after tapping "أوردر جماعي" → deep link shared
 * AC2: Friends join via deep link — see grouped items and can add their own
 * AC3: Max 4 participants enforced
 * AC4: Real-time sync via polling (10s) until Socket.IO is enabled
 * AC5: Creator sees "ادفع" — checkout shows all items + single delivery fee
 * AC6: Single payment by creator; participants notified via FCM
 * AC7: Expiry countdown + auto-dismiss toast
 */
import React, { useEffect, useRef, useState, useCallback } from 'react'
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
  ToastAndroid,
  Share,
  ScrollView,
  ActivityIndicator,
} from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import {
  useGroupCart,
  useJoinGroupCart,
  useRemoveGroupCartItem,
  useGroupCartCheckout,
} from '../../hooks/useGroupCart'
import { useAddresses } from '../../hooks/useAddresses'
import type { GroupCartItem, GroupCartParticipant } from '@hamama/shared-types'

// ─── Expiry Countdown ─────────────────────────────────────────────────────────

function useExpiryCountdown(expiresAt: string | undefined): string | null {
  const [display, setDisplay] = useState<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (!expiresAt) return

    function tick() {
      const diff = new Date(expiresAt!).getTime() - Date.now()
      if (diff <= 0) {
        setDisplay(null)
        if (timerRef.current) clearInterval(timerRef.current)
      } else {
        const minutes = Math.floor(diff / 60000)
        const seconds = Math.floor((diff % 60000) / 1000)
        setDisplay(`${minutes}:${seconds.toString().padStart(2, '0')}`)
      }
    }

    tick()
    timerRef.current = setInterval(tick, 1000)
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [expiresAt])

  return display
}

// ─── Participant Avatar ────────────────────────────────────────────────────────

function ParticipantChip({ participant }: { participant: GroupCartParticipant }) {
  return (
    <View style={styles.participantChip}>
      <Text style={styles.participantPhone}>{participant.phone}</Text>
      {participant.isCreator && <Text style={styles.creatorBadge}>  قائد</Text>}
    </View>
  )
}

// ─── Item Row ─────────────────────────────────────────────────────────────────

function GroupCartItemRow({
  item,
  currentUserId,
  onRemove,
  removing,
}: {
  item: GroupCartItem
  currentUserId: string
  onRemove: (itemId: string) => void
  removing: boolean
}) {
  const isOwner = item.addedById === currentUserId
  return (
    <View style={styles.itemRow}>
      <View style={styles.itemInfo}>
        <Text style={styles.itemName}>{item.productName}</Text>
        <Text style={styles.itemMerchant}>{item.merchantName}</Text>
        <Text style={styles.itemQtyPrice}>
          {item.quantity} × {item.unitPrice.toFixed(2)} ج.م
        </Text>
      </View>
      {isOwner && (
        <TouchableOpacity
          onPress={() => onRemove(item.id)}
          disabled={removing}
          accessibilityLabel={`احذف ${item.productName}`}
          style={styles.removeButton}
        >
          <Text style={styles.removeButtonText}>✕</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function GroupCartScreen() {
  const router = useRouter()
  const { token } = useLocalSearchParams<{ token: string }>()
  const currentUserId = getAuth().currentUser?.uid ?? ''

  const { data: cart, isLoading, error } = useGroupCart(token ?? null)
  const { mutateAsync: joinCart, isPending: joining } = useJoinGroupCart()
  const { mutateAsync: removeItem, isPending: removing } = useRemoveGroupCartItem(token ?? '')
  const { mutateAsync: checkout, isPending: checkingOut } = useGroupCartCheckout(token ?? '')
  const { data: addressesData } = useAddresses()

  const countdown = useExpiryCountdown(cart?.expiresAt)

  // Auto-join when navigating from deep link (not yet a participant)
  const hasAttemptedJoin = useRef(false)
  useEffect(() => {
    if (!cart || !token || hasAttemptedJoin.current) return
    const isParticipant = cart.participants.some((p) => p.userId === currentUserId)
    if (!isParticipant) {
      hasAttemptedJoin.current = true
      joinCart(token).catch((err: Error) => {
        const msg = err.message.includes('الحد الأقصى')
          ? 'الأوردر الجماعي وصل للحد الأقصى (4 أشخاص)'
          : 'مش قادر تنضم دلوقتي'
        if (Platform.OS === 'android') ToastAndroid.show(msg, ToastAndroid.SHORT)
        else Alert.alert('', msg)
      })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart, token])

  // Expiry notification
  useEffect(() => {
    if (cart?.status === 'expired') {
      const msg = 'انتهت مدة الأوردر الجماعي'
      if (Platform.OS === 'android') ToastAndroid.show(msg, ToastAndroid.LONG)
      else Alert.alert('', msg)
    }
  }, [cart?.status])

  const showToast = useCallback((msg: string) => {
    if (Platform.OS === 'android') ToastAndroid.show(msg, ToastAndroid.SHORT)
    else Alert.alert('', msg)
  }, [])

  async function handleShare() {
    if (!token) return
    try {
      await Share.share({
        message: `انضم لأوردرنا الجماعي على حمامة! 🕊️\nhamama-customer://group/${token}`,
        title: 'أوردر جماعي — حمامة',
      })
    } catch {
      // User cancelled share dialog
    }
  }

  async function handleCheckout() {
    if (!cart || !token) return
    const addresses = addressesData?.addresses ?? []
    const defaultAddress = addresses[0]
    if (!defaultAddress) {
      showToast('أضف عنوان توصيل أولاً')
      router.push('/(profile)/add-address' as never)
      return
    }
    try {
      const result = await checkout({
        deliveryAddressId: defaultAddress.id,
        paymentMethod: 'cash_on_delivery',
      })
      router.push(`/(home)/order/${result.orderId}` as never)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فيه مشكلة — جرّب تاني')
    }
  }

  async function handleRemove(itemId: string) {
    if (!token) return
    try {
      await removeItem(itemId)
    } catch {
      showToast('مش قادر تحذف دلوقتي')
    }
  }

  // ─── Render states ───────────────────────────────────────────────────────────

  if (isLoading || joining) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    )
  }

  if (error || !cart) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>الأوردر الجماعي ده مش موجود أو اتحذف</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>ارجع</Text>
        </TouchableOpacity>
      </View>
    )
  }

  const isCreator = cart.creatorId === currentUserId
  const isExpired = cart.status === 'expired'
  const isCheckedOut = cart.status === 'checked_out'
  const isClosed = isExpired || isCheckedOut

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* ── Header ─────────────────────────────────────────────── */}
      <View style={styles.header}>
        <Text style={styles.title}>أوردر جماعي 🕊️</Text>
        {countdown && !isClosed && (
          <Text style={styles.countdown}>ينتهي في {countdown}</Text>
        )}
        {isExpired && <Text style={styles.expiredBadge}>انتهت المدة</Text>}
        {isCheckedOut && <Text style={styles.checkedOutBadge}>تم الدفع ✓</Text>}
      </View>

      {/* ── Participants ────────────────────────────────────────── */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          المشتركون ({cart.participants.length}/{4})
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.participantRow}>
            {cart.participants.map((p) => (
              <ParticipantChip key={p.userId} participant={p} />
            ))}
          </View>
        </ScrollView>
      </View>

      {/* ── Share button (creator only, while open) ─────────────── */}
      {isCreator && !isClosed && (
        <TouchableOpacity
          style={styles.shareButton}
          onPress={handleShare}
          accessibilityLabel="شارك رابط الأوردر الجماعي"
        >
          <Text style={styles.shareButtonText}>📤  شارك الرابط مع أصحابك</Text>
        </TouchableOpacity>
      )}

      {/* ── Items ───────────────────────────────────────────────── */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>المنتجات ({cart.items.length})</Text>
        {cart.items.length === 0 ? (
          <Text style={styles.emptyItems}>لسه محدش أضاف حاجة</Text>
        ) : (
          <FlatList
            data={cart.items}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <GroupCartItemRow
                item={item}
                currentUserId={currentUserId}
                onRemove={handleRemove}
                removing={removing}
              />
            )}
            scrollEnabled={false}
          />
        )}
      </View>

      {/* ── Totals ──────────────────────────────────────────────── */}
      <View style={styles.totals}>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>المنتجات</Text>
          <Text style={styles.totalValue}>{cart.itemTotal.toFixed(2)} ج.م</Text>
        </View>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>التوصيل</Text>
          <Text style={styles.totalValue}>{cart.deliveryFee.toFixed(2)} ج.م</Text>
        </View>
        <View style={[styles.totalRow, styles.grandTotalRow]}>
          <Text style={styles.grandTotalLabel}>الإجمالي</Text>
          <Text style={styles.grandTotalValue}>{cart.grandTotal.toFixed(2)} ج.م</Text>
        </View>
      </View>

      {/* ── Checkout CTA (creator only, while open) ─────────────── */}
      {isCreator && !isClosed && (
        <TouchableOpacity
          style={[styles.checkoutButton, checkingOut && styles.checkoutButtonDisabled]}
          onPress={handleCheckout}
          disabled={checkingOut || cart.items.length === 0}
          accessibilityLabel="ادفع"
          accessibilityRole="button"
        >
          {checkingOut ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.checkoutButtonText}>ادفع {cart.grandTotal.toFixed(2)} ج.م</Text>
          )}
        </TouchableOpacity>
      )}

      {/* ── Note for non-creator ─────────────────────────────────── */}
      {!isCreator && !isClosed && (
        <Text style={styles.waitingNote}>بتنتظر القائد يدفع ويتأكد الأوردر</Text>
      )}
    </ScrollView>
  )
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  errorText: { fontFamily: 'Tajawal-Regular', fontSize: 16, color: colors.textSecondary, marginBottom: spacing.md, textAlign: 'center' },
  backButton: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, backgroundColor: colors.primary, borderRadius: 8 },
  backButtonText: { color: '#fff', fontFamily: 'Tajawal-Bold', fontSize: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  title: { fontFamily: 'Tajawal-Bold', fontSize: 22, color: colors.textPrimary },
  countdown: { fontFamily: 'Tajawal-Regular', fontSize: 14, color: colors.warning ?? '#F59E0B' },
  expiredBadge: { fontFamily: 'Tajawal-Regular', fontSize: 13, color: colors.error ?? '#EF4444', backgroundColor: '#FEE2E2', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  checkedOutBadge: { fontFamily: 'Tajawal-Regular', fontSize: 13, color: '#10B981', backgroundColor: '#D1FAE5', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  section: { marginBottom: spacing.md },
  sectionTitle: { fontFamily: 'Tajawal-Bold', fontSize: 16, color: colors.textPrimary, marginBottom: spacing.sm },
  participantRow: { flexDirection: 'row', gap: spacing.sm },
  participantChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface ?? '#F3F4F6', borderRadius: 20, paddingHorizontal: spacing.sm, paddingVertical: 4, marginLeft: spacing.xs },
  participantPhone: { fontFamily: 'Tajawal-Regular', fontSize: 13, color: colors.textPrimary },
  creatorBadge: { fontFamily: 'Tajawal-Bold', fontSize: 12, color: colors.primary },
  shareButton: { backgroundColor: colors.primary + '20', borderRadius: 10, paddingVertical: spacing.sm, alignItems: 'center', marginBottom: spacing.md, borderWidth: 1, borderColor: colors.primary },
  shareButtonText: { fontFamily: 'Tajawal-Bold', fontSize: 15, color: colors.primary },
  emptyItems: { fontFamily: 'Tajawal-Regular', fontSize: 14, color: colors.textSecondary, textAlign: 'center', marginVertical: spacing.md },
  itemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border ?? '#E5E7EB' },
  itemInfo: { flex: 1 },
  itemName: { fontFamily: 'Tajawal-Bold', fontSize: 15, color: colors.textPrimary },
  itemMerchant: { fontFamily: 'Tajawal-Regular', fontSize: 13, color: colors.textSecondary },
  itemQtyPrice: { fontFamily: 'Tajawal-Regular', fontSize: 13, color: colors.textSecondary },
  removeButton: { padding: spacing.sm },
  removeButtonText: { fontSize: 16, color: colors.error ?? '#EF4444' },
  totals: { backgroundColor: colors.surface ?? '#F9FAFB', borderRadius: 12, padding: spacing.md, marginBottom: spacing.md },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.xs },
  totalLabel: { fontFamily: 'Tajawal-Regular', fontSize: 15, color: colors.textSecondary },
  totalValue: { fontFamily: 'Tajawal-Regular', fontSize: 15, color: colors.textPrimary },
  grandTotalRow: { borderTopWidth: 1, borderTopColor: colors.border ?? '#E5E7EB', paddingTop: spacing.xs, marginTop: spacing.xs },
  grandTotalLabel: { fontFamily: 'Tajawal-Bold', fontSize: 17, color: colors.textPrimary },
  grandTotalValue: { fontFamily: 'Tajawal-Bold', fontSize: 17, color: colors.primary },
  checkoutButton: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: spacing.md, alignItems: 'center' },
  checkoutButtonDisabled: { opacity: 0.5 },
  checkoutButtonText: { fontFamily: 'Tajawal-Bold', fontSize: 18, color: '#fff' },
  waitingNote: { textAlign: 'center', fontFamily: 'Tajawal-Regular', fontSize: 14, color: colors.textSecondary, marginTop: spacing.sm },
})
