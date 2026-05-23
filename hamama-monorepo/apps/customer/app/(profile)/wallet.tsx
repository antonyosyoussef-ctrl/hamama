/**
 * WalletScreen — Story 12.5: Hamama Pay Wallet Ledger & Top-Up
 *
 * AC1: Shows current balance (EGP), pending transactions, completed, failed, top-up CTA.
 * AC2: Top-up flow → amount picker → Paymob iframe WebView → poll balance on return.
 * AC3: Empty state for first-time wallet.
 *
 * Route: (profile)/wallet
 * NFR-05.1: Arabic (ar-EG) primary language. RTL (NFR-05.4).
 * NFR-05.3: Min touch target 48dp.
 * UX-DR21: Skeleton loading for balance + history.
 */
import React, { useCallback, useState } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SectionList,
  ActivityIndicator,
  Modal,
  Alert,
  Linking,
  Platform,
} from 'react-native'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'
import { useWallet, useInvalidateWallet } from '../../hooks/useWallet'
import { useWalletTopUp } from '../../hooks/useWalletTopUp'
import type { WalletTransaction } from '@hamama/shared-types'

// ─── Preset top-up amounts ────────────────────────────────────────────────────
const PRESET_AMOUNTS = [50, 100, 200, 500]

// ─── Skeleton ────────────────────────────────────────────────────────────────
function Skeleton({ width, height, style }: { width: number | string; height: number; style?: object }) {
  return (
    <View
      style={[
        { width: width as number, height, borderRadius: 6, backgroundColor: '#E8E8E8' },
        style,
      ]}
    />
  )
}

function BalanceSkeleton() {
  return (
    <View style={styles.balanceCard}>
      <Skeleton width={80} height={14} style={{ marginBottom: 12 }} />
      <Skeleton width={160} height={36} style={{ marginBottom: 8 }} />
      <Skeleton width={120} height={12} />
    </View>
  )
}

// ─── Transaction row ─────────────────────────────────────────────────────────
function TxRow({ tx }: { tx: WalletTransaction }) {
  const isCredit = tx.type === 'top_up' || tx.type === 'order_refund' || tx.type === 'reservation_release'
  const amountColor =
    tx.status === 'failed'
      ? colors.textSecondary
      : isCredit
        ? colors.success ?? '#1B7A1B'
        : colors.error ?? '#C00'

  const amountPrefix = tx.status === 'failed' ? '' : isCredit ? '+' : '-'

  return (
    <View style={styles.txRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.txDesc}>{tx.descriptionAr}</Text>
        <Text style={styles.txDate}>
          {new Date(tx.createdAt).toLocaleDateString('ar-EG', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[styles.txAmount, { color: amountColor }]}>
          {amountPrefix}
          {parseFloat(tx.amountEgp).toFixed(2)} EGP
        </Text>
        {tx.status === 'pending' && (
          <Text style={styles.txPending}>بنأكد العملية...</Text>
        )}
        {tx.status === 'failed' && (
          <Text style={styles.txFailed}>العملية فشلت — مفيش خصم</Text>
        )}
      </View>
    </View>
  )
}

// ─── Top-Up Modal ─────────────────────────────────────────────────────────────
interface TopUpModalProps {
  visible: boolean
  onClose: () => void
  onSuccess: () => void
}

function TopUpModal({ visible, onClose, onSuccess }: TopUpModalProps) {
  const [selected, setSelected] = useState<number | null>(null)
  const [customAmount, setCustomAmount] = useState('')
  const { mutate: initiateTopUp, isPending } = useWalletTopUp()

  const effectiveAmount = selected ?? (customAmount ? parseInt(customAmount, 10) : null)

  const handleTopUp = useCallback(() => {
    if (!effectiveAmount || effectiveAmount <= 0) {
      Alert.alert('خطأ', 'اختار مبلغ صحيح')
      return
    }
    initiateTopUp(effectiveAmount, {
      onSuccess: (data) => {
        // Open Paymob iframe URL in the system browser (or WebView in production)
        Linking.openURL(data.paymobIframeUrl).catch(() => {
          Alert.alert('خطأ', 'مش قادر يفتح صفحة الدفع')
        })
        onClose()
        // After a brief delay, invalidate wallet so balance refreshes when user returns
        setTimeout(onSuccess, 3000)
      },
      onError: (err) => {
        Alert.alert('خطأ', err.message ?? 'حصل خطأ أثناء الشحن')
      },
    })
  }, [effectiveAmount, initiateTopUp, onClose, onSuccess])

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalSheet}>
          <Text style={styles.modalTitle}>شحن حمامة Pay</Text>

          <Text style={styles.modalLabel}>اختار المبلغ</Text>
          <View style={styles.presetRow}>
            {PRESET_AMOUNTS.map((amt) => (
              <TouchableOpacity
                key={amt}
                style={[
                  styles.presetChip,
                  selected === amt && styles.presetChipActive,
                ]}
                onPress={() => {
                  setSelected(amt)
                  setCustomAmount('')
                }}
              >
                <Text
                  style={[
                    styles.presetChipText,
                    selected === amt && styles.presetChipTextActive,
                  ]}
                >
                  {amt} EGP
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.topUpBtn, (!effectiveAmount || isPending) && styles.topUpBtnDisabled]}
            onPress={handleTopUp}
            disabled={!effectiveAmount || isPending}
          >
            {isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.topUpBtnText}>اشحن</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelBtnText}>إلغاء</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}

// ─── Main screen ──────────────────────────────────────────────────────────────
type TxSection = {
  title: string
  data: WalletTransaction[]
}

export default function WalletScreen() {
  const router = useRouter()
  const { balance, transactions, isLoading, refetch } = useWallet()
  const invalidateWallet = useInvalidateWallet()
  const [topUpVisible, setTopUpVisible] = useState(false)

  const openTopUp = () => setTopUpVisible(true)
  const closeTopUp = () => setTopUpVisible(false)
  const handleTopUpSuccess = useCallback(() => {
    invalidateWallet()
  }, [invalidateWallet])

  // Group transactions by status for SectionList
  const sections: TxSection[] = React.useMemo(() => {
    const pending = transactions.filter((t) => t.status === 'pending')
    const completed = transactions.filter((t) => t.status === 'completed')
    const failed = transactions.filter((t) => t.status === 'failed')
    const out: TxSection[] = []
    if (pending.length > 0) out.push({ title: 'جارية', data: pending })
    if (completed.length > 0) out.push({ title: 'مكتملة', data: completed })
    if (failed.length > 0) out.push({ title: 'فاشلة', data: failed })
    return out
  }, [transactions])

  const isEmpty = !isLoading && transactions.length === 0

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backArrow}>→</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>حمامة Pay</Text>
      </View>

      {/* Balance Card */}
      {isLoading ? (
        <BalanceSkeleton />
      ) : (
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>رصيدك</Text>
          <Text style={styles.balanceValue}>
            {parseFloat(balance?.availableEgp ?? '0').toFixed(2)} EGP
          </Text>
          {parseFloat(balance?.pendingEgp ?? '0') > 0 && (
            <Text style={styles.pendingLabel}>
              + {parseFloat(balance!.pendingEgp).toFixed(2)} EGP معلقة
            </Text>
          )}
          <TouchableOpacity style={styles.chargeBtn} onPress={openTopUp} testID="charge-btn">
            <Text style={styles.chargeBtnText}>اشحن</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Transactions */}
      {isLoading ? (
        <View style={{ padding: spacing.md }}>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} width="100%" height={56} style={{ marginBottom: 10 }} />
          ))}
        </View>
      ) : isEmpty ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>لسه مفتحتش حمامة Pay — اشحن أول مرة</Text>
          <TouchableOpacity style={styles.chargeBtn} onPress={openTopUp}>
            <Text style={styles.chargeBtnText}>اشحن دلوقتي</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <TxRow tx={item} />}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionHeaderText}>{section.title}</Text>
            </View>
          )}
          contentContainerStyle={{ paddingBottom: 32 }}
          onRefresh={refetch}
          refreshing={isLoading}
        />
      )}

      <TopUpModal
        visible={topUpVisible}
        onClose={closeTopUp}
        onSuccess={handleTopUpSuccess}
      />
    </View>
  )
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background ?? '#F5F5F5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: Platform.OS === 'ios' ? 56 : 24,
    paddingBottom: spacing.sm,
    backgroundColor: colors.surface ?? '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: colors.border ?? '#E0E0E0',
  },
  backBtn: {
    padding: spacing.sm,
    minWidth: 48,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backArrow: {
    fontSize: 20,
    color: colors.primary ?? '#1E8C45',
    transform: [{ scaleX: -1 }],
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    color: colors.text ?? '#1A1A1A',
    marginRight: 48, // compensate for back button
  },
  balanceCard: {
    margin: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.primary ?? '#1E8C45',
    borderRadius: 16,
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 4,
  },
  balanceValue: {
    fontSize: 36,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  pendingLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    marginBottom: spacing.md,
  },
  chargeBtn: {
    marginTop: spacing.sm,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 32,
    paddingVertical: 10,
    borderRadius: 24,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chargeBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary ?? '#1E8C45',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  emptyText: {
    fontSize: 16,
    color: colors.textSecondary ?? '#888',
    textAlign: 'center',
    marginBottom: spacing.lg,
    lineHeight: 26,
  },
  sectionHeader: {
    backgroundColor: colors.background ?? '#F5F5F5',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  sectionHeaderText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary ?? '#888',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface ?? '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: colors.border ?? '#F0F0F0',
  },
  txDesc: {
    fontSize: 14,
    color: colors.text ?? '#1A1A1A',
    fontWeight: '500',
  },
  txDate: {
    fontSize: 12,
    color: colors.textSecondary ?? '#888',
    marginTop: 2,
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '700',
  },
  txPending: {
    fontSize: 11,
    color: '#F59E0B',
    marginTop: 2,
  },
  txFailed: {
    fontSize: 11,
    color: colors.error ?? '#C00',
    marginTop: 2,
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface ?? '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: spacing.lg,
    paddingBottom: 40,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text ?? '#1A1A1A',
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  modalLabel: {
    fontSize: 14,
    color: colors.textSecondary ?? '#888',
    marginBottom: spacing.sm,
    textAlign: 'right',
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
    gap: 8,
  },
  presetChip: {
    width: '22%',
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.border ?? '#E0E0E0',
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
  presetChipActive: {
    borderColor: colors.primary ?? '#1E8C45',
    backgroundColor: (colors.primary ?? '#1E8C45') + '15',
  },
  presetChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text ?? '#1A1A1A',
  },
  presetChipTextActive: {
    color: colors.primary ?? '#1E8C45',
  },
  topUpBtn: {
    backgroundColor: colors.primary ?? '#1E8C45',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    minHeight: 52,
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  topUpBtnDisabled: {
    opacity: 0.5,
  },
  topUpBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: 12,
    minHeight: 48,
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    color: colors.textSecondary ?? '#888',
  },
})
