/**
 * Corporate Checkout Screen — Story 12.4: B2B Corporate Catering
 *
 * Single-field-per-screen pattern (UX-DR22) for corporate catering orders.
 * Steps: Account → Date → Window → Budget Review → Confirm
 *
 * AC2: Delivery date picker, window selector, budget, participant count, bulk quantity stepper.
 * AC3: Inline Arabic violation banner on limit violations.
 * RTL throughout (NFR-05.4).
 */
import React, { useState, useCallback, useMemo } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  I18nManager,
  TextInput,
} from 'react-native'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'
import { useCartStore, DELIVERY_FEE_EGP } from '../../stores/cart.store'
import { useAddresses } from '../../hooks/useAddresses'
import { useCorporateAccounts } from '../../hooks/useCorporateAccounts'
import { useCorporateCheckout } from '../../hooks/useCorporateCheckout'
import type { CorporateAccount, CorporateViolation } from '@hamama/shared-types'

I18nManager.forceRTL(true)

type CorporateCheckoutStep = 1 | 2 | 3 | 4 | 5

const DELIVERY_WINDOWS = [
  '08:00–10:00',
  '10:00–12:00',
  '12:00–14:00',
  '14:00–16:00',
  '16:00–18:00',
]

// Minimum days ahead for corporate orders
const MIN_DAYS_AHEAD = 1

function formatDateAr(date: Date): string {
  return date.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
}

function getMinDate(): Date {
  const d = new Date()
  d.setDate(d.getDate() + MIN_DAYS_AHEAD)
  return d
}

function dateToIso(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export default function CorporateCheckoutScreen() {
  const router = useRouter()

  // ─── State ──────────────────────────────────────────────────────────────────
  const [step, setStep] = useState<CorporateCheckoutStep>(1)
  const [selectedAccount, setSelectedAccount] = useState<CorporateAccount | null>(null)
  const [deliveryDate, setDeliveryDate] = useState<Date>(getMinDate())
  const [deliveryWindow, setDeliveryWindow] = useState<string>(DELIVERY_WINDOWS[2]!)
  const [participantCount, setParticipantCount] = useState(10)

  // ─── Hooks ──────────────────────────────────────────────────────────────────
  const items = useCartStore((s) => s.items)
  const itemsTotal = useCartStore((s) => s.itemsTotal)
  const { addresses } = useAddresses()
  const { accounts, isLoading: accountsLoading } = useCorporateAccounts()
  const { validate, placeOrder } = useCorporateCheckout()

  const activeAddress = useMemo(
    () => addresses?.find((a) => a.isDefault) ?? addresses?.[0] ?? null,
    [addresses],
  )

  const totalAmount = itemsTotal + DELIVERY_FEE_EGP

  // ─── Violation banner ────────────────────────────────────────────────────────
  const violations: CorporateViolation[] = validate.data?.ok === false
    ? validate.data.violations
    : []

  // ─── Handlers ───────────────────────────────────────────────────────────────

  const handleSelectAccount = useCallback((account: CorporateAccount) => {
    setSelectedAccount(account)
    setStep(2)
  }, [])

  const handleAdvanceDateStep = useCallback(() => setStep(3), [])
  const handleAdvanceWindowStep = useCallback(() => setStep(4), [])
  const handleAdvanceBudgetStep = useCallback(async () => {
    if (!selectedAccount || !activeAddress) return
    const payload = {
      corporateAccountId: selectedAccount.id,
      deliveryDate: dateToIso(deliveryDate),
      deliveryWindow,
      budgetEgp: totalAmount,
      participantCount,
      deliveryAddressId: activeAddress.id,
      items: items.map((item) => ({
        productId: item.productId,
        merchantId: item.merchantId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        productName: item.productName ?? '',
      })),
      paymentMethod: 'cash_on_delivery' as const,
    }

    const result = await validate.mutateAsync(payload)
    if (result.ok) {
      setStep(5)
    }
    // If not ok, violations are displayed in the UI
  }, [selectedAccount, activeAddress, deliveryDate, deliveryWindow, participantCount, totalAmount, items, validate])

  const handlePlaceOrder = useCallback(async () => {
    if (!selectedAccount || !activeAddress) return
    const payload = {
      corporateAccountId: selectedAccount.id,
      deliveryDate: dateToIso(deliveryDate),
      deliveryWindow,
      budgetEgp: totalAmount,
      participantCount,
      deliveryAddressId: activeAddress.id,
      items: items.map((item) => ({
        productId: item.productId,
        merchantId: item.merchantId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        productName: item.productName ?? '',
      })),
      paymentMethod: 'cash_on_delivery' as const,
    }

    const result = await placeOrder.mutateAsync(payload)
    useCartStore.getState().clear()
    router.replace({
      pathname: '/(home)/order-confirmation',
      params: {
        orderId: result.orderId,
        etaMin: '60',
        etaMax: '120',
        firstOrder: 'false',
        paymentMethod: 'cash_on_delivery',
        cashAmountDue: String(totalAmount),
        receiptUrl: result.receiptUrl ?? '',
        isCorporate: 'true',
      },
    } as never)
  }, [selectedAccount, activeAddress, deliveryDate, deliveryWindow, participantCount, totalAmount, items, placeOrder, router])

  // ─── Steps ───────────────────────────────────────────────────────────────────

  if (accountsLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    )
  }

  // Step 1: Choose corporate account
  if (step === 1) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.header}>اختر الحساب التجاري</Text>
        {accounts.map((account) => (
          <TouchableOpacity
            key={account.id}
            style={[styles.accountCard, selectedAccount?.id === account.id && styles.accountCardSelected]}
            onPress={() => handleSelectAccount(account)}
            accessibilityRole="button"
            accessibilityLabel={account.companyName}
          >
            <Text style={styles.accountName}>{account.companyName}</Text>
            <Text style={styles.accountSub}>{account.officeAddress}</Text>
          </TouchableOpacity>
        ))}
        {accounts.length === 0 && (
          <Text style={styles.emptyText}>مش عندك حسابات تجارية فعلاً</Text>
        )}
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>رجوع</Text>
        </TouchableOpacity>
      </ScrollView>
    )
  }

  // Step 2: Choose delivery date
  if (step === 2) {
    const daysAhead = [1, 2, 3, 4, 5, 6, 7]
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.header}>اختر يوم التسليم</Text>
        {daysAhead.map((d) => {
          const date = new Date()
          date.setDate(date.getDate() + d)
          const selected = dateToIso(deliveryDate) === dateToIso(date)
          return (
            <TouchableOpacity
              key={d}
              style={[styles.optionCard, selected && styles.optionCardSelected]}
              onPress={() => setDeliveryDate(date)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                {formatDateAr(date)}
              </Text>
            </TouchableOpacity>
          )
        })}
        <TouchableOpacity style={styles.primaryBtn} onPress={handleAdvanceDateStep} accessibilityRole="button" accessibilityLabel="التالي — تاريخ">
          <Text style={styles.primaryBtnText}>التالي</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.backBtn} onPress={() => setStep(1)}>
          <Text style={styles.backBtnText}>رجوع</Text>
        </TouchableOpacity>
      </ScrollView>
    )
  }

  // Step 3: Choose delivery window
  if (step === 3) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.header}>اختر ميعاد التسليم</Text>
        {DELIVERY_WINDOWS.map((w) => {
          const selected = deliveryWindow === w
          return (
            <TouchableOpacity
              key={w}
              style={[styles.optionCard, selected && styles.optionCardSelected]}
              onPress={() => setDeliveryWindow(w)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{w}</Text>
            </TouchableOpacity>
          )
        })}
        <TouchableOpacity style={styles.primaryBtn} onPress={handleAdvanceWindowStep} accessibilityRole="button" accessibilityLabel="التالي — نافذة">
          <Text style={styles.primaryBtnText}>التالي</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.backBtn} onPress={() => setStep(2)}>
          <Text style={styles.backBtnText}>رجوع</Text>
        </TouchableOpacity>
      </ScrollView>
    )
  }

  // Step 4: Budget review + participant count
  if (step === 4) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.header}>مراجعة الميزانية</Text>

        {/* Participant count stepper */}
        <View style={styles.row}>
          <Text style={styles.label}>عدد المشاركين</Text>
          <View style={styles.stepper}>
            <TouchableOpacity
              style={styles.stepperBtn}
              onPress={() => setParticipantCount((c) => Math.max(1, c - 1))}
              accessibilityLabel="تقليل عدد المشاركين"
            >
              <Text style={styles.stepperBtnText}>–</Text>
            </TouchableOpacity>
            <Text style={styles.stepperValue}>{String(participantCount)}</Text>
            <TouchableOpacity
              style={styles.stepperBtn}
              onPress={() => setParticipantCount((c) => c + 1)}
              accessibilityLabel="زيادة عدد المشاركين"
            >
              <Text style={styles.stepperBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Budget summary */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>قيمة الطلب</Text>
            <Text style={styles.summaryValue}>{itemsTotal.toFixed(2)} ج.م</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>رسوم التوصيل</Text>
            <Text style={styles.summaryValue}>{DELIVERY_FEE_EGP} ج.م</Text>
          </View>
          <View style={[styles.summaryRow, styles.summaryTotal]}>
            <Text style={styles.summaryTotalLabel}>الإجمالي</Text>
            <Text style={styles.summaryTotalValue}>{totalAmount.toFixed(2)} ج.م</Text>
          </View>
          {selectedAccount && (
            <Text style={styles.budgetLimit}>
              الحد المسموح: {(selectedAccount.limits as unknown as { perOrderBudgetEgp: number }).perOrderBudgetEgp} ج.م
            </Text>
          )}
        </View>

        {/* Violations banner */}
        {violations.length > 0 && (
          <View style={styles.violationsBanner} accessibilityLiveRegion="polite">
            {violations.map((v, i) => (
              <Text key={i} style={styles.violationText}>
                ⚠ {v.message}
                {v.ingredientLabelAr ? ` (${v.ingredientLabelAr})` : ''}
              </Text>
            ))}
          </View>
        )}

        <TouchableOpacity
          style={[styles.primaryBtn, validate.isPending && styles.primaryBtnDisabled]}
          onPress={handleAdvanceBudgetStep}
          disabled={validate.isPending}
          accessibilityRole="button"
          accessibilityLabel="مراجعة الطلب"
        >
          {validate.isPending
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.primaryBtnText}>مراجعة الطلب</Text>}
        </TouchableOpacity>

        <TouchableOpacity style={styles.backBtn} onPress={() => { validate.reset(); setStep(3) }}>
          <Text style={styles.backBtnText}>رجوع</Text>
        </TouchableOpacity>
      </ScrollView>
    )
  }

  // Step 5: Confirm
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.header}>تأكيد طلب الكيترينج</Text>

      <View style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>الشركة</Text>
          <Text style={styles.summaryValue}>{selectedAccount?.companyName}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>يوم التسليم</Text>
          <Text style={styles.summaryValue}>{formatDateAr(deliveryDate)}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>ميعاد التسليم</Text>
          <Text style={styles.summaryValue}>{deliveryWindow}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>عدد المشاركين</Text>
          <Text style={styles.summaryValue}>{String(participantCount)}</Text>
        </View>
        <View style={[styles.summaryRow, styles.summaryTotal]}>
          <Text style={styles.summaryTotalLabel}>الإجمالي</Text>
          <Text style={styles.summaryTotalValue}>{totalAmount.toFixed(2)} ج.م</Text>
        </View>
      </View>

      {placeOrder.error && (
        <View style={styles.violationsBanner}>
          <Text style={styles.violationText}>{placeOrder.error.message}</Text>
        </View>
      )}

      <TouchableOpacity
        style={[styles.primaryBtn, placeOrder.isPending && styles.primaryBtnDisabled]}
        onPress={handlePlaceOrder}
        disabled={placeOrder.isPending}
        accessibilityRole="button"
        accessibilityLabel="تأكيد الطلب"
      >
        {placeOrder.isPending
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.primaryBtnText}>تأكيد الطلب</Text>}
      </TouchableOpacity>

      <TouchableOpacity style={styles.backBtn} onPress={() => setStep(4)}>
        <Text style={styles.backBtnText}>رجوع</Text>
      </TouchableOpacity>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
    direction: 'rtl',
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  header: {
    fontSize: 22,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.lg,
    writingDirection: 'rtl',
  },
  accountCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  accountCardSelected: {
    borderColor: colors.primary,
  },
  accountName: {
    fontSize: 16,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  accountSub: {
    fontSize: 13,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    writingDirection: 'rtl',
    marginTop: 2,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    marginVertical: spacing.xl,
    writingDirection: 'rtl',
  },
  optionCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight ?? colors.primary + '22',
  },
  optionText: {
    fontSize: 15,
    fontFamily: 'Tajawal-Regular',
    color: colors.text,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  optionTextSelected: {
    fontFamily: 'Tajawal-Bold',
    color: colors.primary,
  },
  row: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 15,
    fontFamily: 'Tajawal-Regular',
    color: colors.text,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepperBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepperBtnText: {
    fontSize: 20,
    color: '#fff',
    fontFamily: 'Tajawal-Bold',
    lineHeight: 24,
  },
  stepperValue: {
    fontSize: 18,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    minWidth: 36,
    textAlign: 'center',
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  summaryRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  summaryLabel: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  summaryValue: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.text,
    textAlign: 'left',
  },
  summaryTotal: {
    borderTopWidth: 1,
    borderTopColor: colors.border ?? '#e0e0e0',
    paddingTop: spacing.sm,
    marginTop: spacing.sm,
  },
  summaryTotalLabel: {
    fontSize: 16,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  summaryTotalValue: {
    fontSize: 16,
    fontFamily: 'Tajawal-Bold',
    color: colors.primary,
  },
  budgetLimit: {
    fontSize: 12,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    writingDirection: 'rtl',
    marginTop: spacing.xs,
  },
  violationsBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
  },
  violationText: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: '#92400E',
    textAlign: 'right',
    writingDirection: 'rtl',
    marginBottom: spacing.xs,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  primaryBtnDisabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    fontSize: 16,
    fontFamily: 'Tajawal-Bold',
    color: '#fff',
    writingDirection: 'rtl',
  },
  backBtn: {
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  backBtnText: {
    fontSize: 15,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    writingDirection: 'rtl',
  },
})
