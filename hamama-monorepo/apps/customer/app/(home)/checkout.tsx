/**
 * Checkout Screen — Story 4.1 + Story 4.3 + Story 11.2 + Story 12.6
 *
 * 3-step checkout flow: Location → Payment → Confirm.
 * Single-field-per-screen pattern (UX-DR22).
 * RTL layout with Tajawal font throughout.
 * Story 4.3: Digital payment (Vodafone Cash / InstaPay) via Paymob.
 * Story 11.2: Schedule picker for future/recurring orders.
 * Story 12.6: Hamama Pay balance checkout + race-condition error handling.
 */
import React, { useState, useCallback, useMemo, useEffect } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  I18nManager,
} from 'react-native'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'
import { useCartStore, DELIVERY_FEE_EGP } from '../../stores/cart.store'
import { useCreateOrder } from '../../hooks/useCreateOrder'
import { useFirstOrderEligibility } from '../../hooks/useFirstOrderEligibility'
import { useAddresses } from '../../hooks/useAddresses'
import { useDigitalPayment } from '../../hooks/useDigitalPayment'
import { usePaymentStatus } from '../../hooks/usePaymentStatus'
import { AddressSelectionSheet } from '../../components/AddressSelectionSheet'
import { MultiShopCartSummary } from '../../components/MultiShopCartSummary'
import { PaymentProcessingOverlay } from '../../components/PaymentProcessingOverlay'
import { SchedulePickerModal } from '../../components/SchedulePickerModal'
import type { CustomerAddress } from '@hamama/shared-types'
import { useReferralStore } from '../../stores/referral.store'
import { useHamamaPlus } from '../../hooks/useHamamaPlus'
import { useCreateScheduledOrder } from '../../hooks/useScheduledOrders'
import type { SchedulePickerResult } from '../../components/SchedulePickerModal'
import { useQuery } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { getLoyaltyBalance } from '@hamama/api-client'
import { useCorporateAccounts } from '../../hooks/useCorporateAccounts'
import { useWallet } from '../../hooks/useWallet'
import { useInvalidateWallet } from '../../hooks/useWallet'
import { PolicyAccordion } from '../../components/PolicyAccordion'

type CheckoutStep = 1 | 2 | 3
type PaymentMethodOption = 'cash_on_delivery' | 'vodafone_cash' | 'instapay' | 'hamama_pay' | 'card' | 'international_card'

export default function CheckoutScreen() {
  const router = useRouter()

  // ─── State ──────────────────────────────────────────────────────────────────
  const [step, setStep] = useState<CheckoutStep>(1)
  const [selectedAddress, setSelectedAddress] = useState<CustomerAddress | null>(null)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodOption>('cash_on_delivery')
  const [showAddressSheet, setShowAddressSheet] = useState(false)

  // ─── Digital Payment State — Story 4.3 ──────────────────────────────────────
  const [paymentOverlayVisible, setPaymentOverlayVisible] = useState(false)
  const [paymentOverlayStatus, setPaymentOverlayStatus] = useState<'processing' | 'retrying' | 'failed' | 'timeout'>('processing')
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null)

  // ─── Scheduled Order State — Story 11.2 ─────────────────────────────────────
  const [showSchedulePicker, setShowSchedulePicker] = useState(false)
  const [scheduledResult, setScheduledResult] = useState<SchedulePickerResult | null>(null)

  // ─── Loyalty State — Story 11.4 ─────────────────────────────────────────────
  const [redeemLoyaltyPoints, setRedeemLoyaltyPoints] = useState(false)
  const auth = getAuth()

  // ─── Store ──────────────────────────────────────────────────────────────────
  const items = useCartStore((s) => s.items)
  const itemsTotal = useCartStore((s) => s.itemsTotal)
  const grandTotal = useCartStore((s) => s.grandTotal)

  // Story 11.4: Loyalty balance query
  const { data: loyaltyBalanceData } = useQuery({
    queryKey: ['loyalty', 'balance'],
    queryFn: async () => {
      const idToken = await auth.currentUser!.getIdToken()
      return getLoyaltyBalance(idToken)
    },
    staleTime: 60_000,
  })

  // ─── Hooks ──────────────────────────────────────────────────────────────────
  const { addresses, isLoading: addressesLoading } = useAddresses()
  const { isFirstOrder, isLoading: eligibilityLoading } = useFirstOrderEligibility()
  const { mutate: submitOrder, isPending, error: orderError, reset: resetError } = useCreateOrder()
  const { mutate: submitScheduledOrder, isPending: isSchedulePending, error: scheduleError, reset: resetScheduleError } = useCreateScheduledOrder()

  // ─── Corporate Access — Story 12.4 ──────────────────────────────────────────
  const { hasAccess: hasCorporateAccess } = useCorporateAccounts()

  // ─── Hamama Pay Wallet — Story 12.6 ─────────────────────────────────────────
  const { balance: walletBalance } = useWallet()
  const invalidateWallet = useInvalidateWallet()
  // Track wallet race error (balance changed between display and submit)
  const [walletRaceError, setWalletRaceError] = useState(false)

  // ─── Digital Payment Hooks — Story 4.3 ──────────────────────────────────────
  const {
    mutate: initiateDigitalPayment,
    isPending: isInitiatingPayment,
  } = useDigitalPayment()

  const {
    data: paymentStatusData,
  } = usePaymentStatus(pendingOrderId, !!pendingOrderId && paymentOverlayVisible)

  // ─── Watch payment status changes ───────────────────────────────────────────
  useEffect(() => {
    if (!paymentStatusData) return

    if (paymentStatusData.paymentStatus === 'payment_confirmed') {
      // Payment succeeded — clear cart and navigate to confirmation
      useCartStore.getState().clear()
      setPendingOrderId(null)
      setPaymentOverlayVisible(false)
      router.replace({
        pathname: '/(home)/order-confirmation',
        params: {
          orderId: paymentStatusData.orderId,
          etaMin: '20',
          etaMax: '35',
          firstOrder: 'false',
          paymentMethod: paymentStatusData.paymentMethod,
          cashAmountDue: '',
        },
      } as never)
    } else if (paymentStatusData.paymentStatus === 'payment_failed') {
      // Payment failed — show error, stay on checkout
      setPaymentOverlayStatus('failed')
    }
  }, [paymentStatusData, router])

  // Auto-select default address
  const activeAddress = useMemo(() => {
    if (selectedAddress) return selectedAddress
    if (!addresses || addresses.length === 0) return null
    return addresses.find((a) => a.isDefault) ?? addresses[0]
  }, [selectedAddress, addresses])

  // Story 7.3: Referral discount (pending code = customer is eligible on first order)
  const pendingReferralCode = useReferralStore((s) => s.pendingCode)
  const REFERRAL_DISCOUNT_EGP = 15
  const referralEligible = !!pendingReferralCode && isFirstOrder === false // server applies only to new users; show hint when code is pending

  // Story 11.1: Hamama Plus subscription
  const { isActive: hasSubscription } = useHamamaPlus()
  const HAMAMA_PLUS_DISCOUNT_PCT = 0.10

  // Calculate display totals
  // Business rule (mirrors backend): pick better discount — never stack
  const loyaltyPointsBalance = loyaltyBalanceData?.balance ?? 0
  const loyaltyRedemptionAmount = redeemLoyaltyPoints && loyaltyPointsBalance >= 10
    ? Math.min(loyaltyPointsBalance, 50)
    : 0
  const subscriptionDiscount10pct = hasSubscription
    ? Math.round(itemsTotal * HAMAMA_PLUS_DISCOUNT_PCT * 100) / 100
    : 0
  const referralDiscountDisplay = pendingReferralCode ? REFERRAL_DISCOUNT_EGP : 0
  const bestDiscount = Math.max(subscriptionDiscount10pct, referralDiscountDisplay, loyaltyRedemptionAmount)
  const showSubscriptionDiscount = hasSubscription && subscriptionDiscount10pct === bestDiscount && subscriptionDiscount10pct > 0
  const showReferralDiscount = !!pendingReferralCode && referralDiscountDisplay === bestDiscount && !showSubscriptionDiscount
  const showLoyaltyDiscount = redeemLoyaltyPoints && loyaltyRedemptionAmount === bestDiscount && loyaltyRedemptionAmount > 0 && !showSubscriptionDiscount && !showReferralDiscount

  const deliveryFee = (isFirstOrder || hasSubscription) ? 0 : DELIVERY_FEE_EGP
  const referralDiscount = showReferralDiscount ? referralDiscountDisplay : 0
  const displayGrandTotal = Math.max(0, itemsTotal + deliveryFee - bestDiscount)

  // ─── Handlers ───────────────────────────────────────────────────────────────

  const handleConfirmLocation = useCallback(() => {
    setStep(2)
  }, [])

  const handleConfirmPayment = useCallback(() => {
    setStep(3)
  }, [])

  const handleSubmitOrder = useCallback(() => {
    if (!activeAddress || isPending || isInitiatingPayment) return
    resetError()
    setWalletRaceError(false)

    const isPaymobDigital = paymentMethod === 'vodafone_cash' || paymentMethod === 'instapay'
    const isHamamaPay = paymentMethod === 'hamama_pay'
    const isCardPayment = paymentMethod === 'card'
    const isIntlCardPayment = paymentMethod === 'international_card'

    submitOrder(
      {
        items: items.map((item) => ({
          productId: item.productId,
          merchantId: item.merchantId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        })),
        deliveryAddressId: activeAddress.id,
        paymentMethod,
        neighborhoodId: activeAddress.neighborhoodId,
        redeemPoints: redeemLoyaltyPoints && loyaltyRedemptionAmount > 0 ? true : undefined,
      },
      {
        onSuccess: (data) => {
          if (isHamamaPay) {
            // Hamama Pay: order confirmed immediately (reservation captured on merchant accept)
            invalidateWallet()
            useCartStore.getState().clear()
            router.replace({
              pathname: '/(home)/order-confirmation',
              params: {
                orderId: data.orderId,
                etaMin: '20',
                etaMax: '35',
                firstOrder: 'false',
                paymentMethod: 'hamama_pay',
                cashAmountDue: '',
              },
            } as never)
            return
          }
          if (isCardPayment) {
            // Card payment: navigate to WebView iframe
            useCartStore.getState().clear()
            router.push({
              pathname: '/(home)/card-payment',
              params: { orderId: data.orderId, saveCard: '1' },
            } as never)
            return
          }
          if (isIntlCardPayment) {
            // International card payment (Visa/Mastercard): navigate to international card WebView
            useCartStore.getState().clear()
            router.push({
              pathname: '/(home)/card-payment-international',
              params: { orderId: data.orderId },
            } as never)
            return
          }
          if (!isPaymobDigital) return // COD handled by useCreateOrder

          // Digital payment: show overlay and initiate Paymob flow
          setPendingOrderId(data.orderId)
          setPaymentOverlayStatus('processing')
          setPaymentOverlayVisible(true)

          initiateDigitalPayment(
            { orderId: data.orderId, paymentMethod: paymentMethod as 'vodafone_cash' | 'instapay' },
            {
              onError: () => {
                // Retry logic is inside useDigitalPayment — this fires after all retries exhausted
                setPaymentOverlayStatus('failed')
              },
            },
          )
        },
        onError: (err: unknown) => {
          // Story 12.6: Wallet race-condition error — keep cart, show toast
          const code = (err as { code?: string })?.code
          if (code === 'WALLET_INSUFFICIENT_BALANCE') {
            setWalletRaceError(true)
            // Don't advance step — cart stays intact (do not clear)
            return
          }
          // Other order creation failures handled by orderError
        },
      },
    )
  }, [activeAddress, items, paymentMethod, isPending, isInitiatingPayment, submitOrder, resetError, initiateDigitalPayment, invalidateWallet, router])

  // ─── Story 11.2: Handle scheduled order confirmation ────────────────────────
  const handleScheduleConfirm = useCallback((result: SchedulePickerResult) => {
    setScheduledResult(result)
    setShowSchedulePicker(false)
  }, [])

  const handleSubmitScheduledOrder = useCallback(() => {
    if (!activeAddress || !scheduledResult || isSchedulePending) return
    resetScheduleError()
    submitScheduledOrder(
      {
        items: items.map((item) => ({
          productId: item.productId,
          merchantId: item.merchantId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          productName: item.productName ?? '',
        })),
        deliveryAddressId: activeAddress.id,
        paymentMethod,
        neighborhoodId: activeAddress.neighborhoodId,
        scheduledFor: scheduledResult.scheduledFor,
        isRecurring: scheduledResult.isRecurring,
      },
      {
        onSuccess: () => {
          useCartStore.getState().clear()
          router.replace({
            pathname: '/(home)/order-confirmation',
            params: {
              orderId: 'scheduled',
              etaMin: '0',
              etaMax: '0',
              firstOrder: 'false',
              paymentMethod,
              cashAmountDue: '',
              scheduledFor: scheduledResult.scheduledFor,
              isRecurring: scheduledResult.isRecurring ? 'true' : 'false',
            },
          } as never)
        },
      },
    )
  }, [activeAddress, items, paymentMethod, scheduledResult, isSchedulePending, submitScheduledOrder, resetScheduleError, router])

  const handleCancelPayment = useCallback(() => {
    // Return to payment selection with cart intact
    setPendingOrderId(null)
    setPaymentOverlayVisible(false)
    setPaymentOverlayStatus('processing')
    setStep(2)
  }, [])

  const handleAddressSelect = useCallback((address: CustomerAddress) => {
    setSelectedAddress(address)
    setShowAddressSheet(false)
  }, [])

  const handleBack = useCallback(() => {
    if (step === 1) {
      router.back()
    } else {
      setStep((s) => (s - 1) as CheckoutStep)
    }
  }, [step, router])

  // ─── Step 1: Location Confirm ───────────────────────────────────────────────

  function renderStep1() {
    if (addressesLoading) {
      return (
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={colors.terracottaGold} />
        </View>
      )
    }

    if (!activeAddress) {
      // No addresses — redirect to GPS picker
      return (
        <View style={styles.centerContent}>
          <Text style={styles.noAddressText}>مفيش عنوان محفوظ</Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => router.push('/(home)/gps-picker' as never)}
            accessibilityRole="button"
            accessibilityLabel="إضافة عنوان جديد"
          >
            <Text style={styles.primaryButtonText}>إضافة عنوان جديد</Text>
          </TouchableOpacity>
        </View>
      )
    }

    return (
      <View style={styles.stepContainer}>
        {/* Corporate account toggle — Story 12.4: only shown for confirmed corporate managers */}
        {hasCorporateAccess && (
          <TouchableOpacity
            style={styles.corporateToggleCard}
            onPress={() => router.push('/(home)/corporate-checkout' as never)}
            accessibilityRole="button"
            accessibilityLabel="طلب باسم الشركة"
          >
            <Text style={styles.corporateToggleIcon}>🏢</Text>
            <View style={styles.corporateToggleTexts}>
              <Text style={styles.corporateToggleTitle}>طلب باسم الشركة</Text>
              <Text style={styles.corporateToggleSub}>تفعيل كيترينج مجمّع مع جدولة وإيصال</Text>
            </View>
            <Text style={styles.corporateToggleArrow}>›</Text>
          </TouchableOpacity>
        )}

        {/* Mini-map placeholder */}
        <View style={styles.miniMap} accessibilityLabel="خريطة لموقع التوصيل">
          <Text style={styles.miniMapPin}>📍</Text>
          <Text style={styles.miniMapCoords}>
            {Number(activeAddress.lat).toFixed(4)}, {Number(activeAddress.lng).toFixed(4)}
          </Text>
        </View>

        {/* Address details */}
        <View style={styles.addressCard}>
          <Text style={styles.addressLabel}>
            {activeAddress.label ?? 'عنوان التوصيل'}
          </Text>
          <Text style={styles.addressNeighborhood}>
            الحي: {activeAddress.neighborhoodId.slice(0, 8)}...
          </Text>
        </View>

        {/* Change address link */}
        <TouchableOpacity
          style={styles.changeLink}
          onPress={() => setShowAddressSheet(true)}
          accessibilityRole="button"
          accessibilityLabel="تغيير العنوان"
        >
          <Text style={styles.changeLinkText}>تغيير العنوان</Text>
        </TouchableOpacity>

        {/* Confirm button */}
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={handleConfirmLocation}
          accessibilityRole="button"
          accessibilityLabel="صح ده مكانك؟"
        >
          <Text style={styles.primaryButtonText}>صح ده مكانك؟ ✓</Text>
        </TouchableOpacity>

        {/* Address Selection Sheet */}
        <AddressSelectionSheet
          visible={showAddressSheet}
          addresses={addresses ?? []}
          selectedAddressId={activeAddress.id}
          onSelect={handleAddressSelect}
          onClose={() => setShowAddressSheet(false)}
          onAddNew={() => {
            setShowAddressSheet(false)
            router.push('/(profile)/add-address' as never)
          }}
        />
      </View>
    )
  }

  // ─── Step 2: Payment Selection ──────────────────────────────────────────────

  function renderStep2() {
    // Story 12.6: Compute wallet eligibility
    const walletAvailable = walletBalance ? parseFloat(walletBalance.availableEgp) : 0
    const walletSufficient = walletAvailable >= displayGrandTotal && displayGrandTotal > 0

    const paymentOptions: { key: PaymentMethodOption; label: string; icon: string; disabled?: boolean; hint?: string }[] = [
      { key: 'cash_on_delivery', label: 'كاش عند الاستلام', icon: '💵' },
      { key: 'vodafone_cash', label: 'فودافون كاش', icon: '📱' },
      { key: 'instapay', label: 'إنستاباي', icon: '🏦' },
      { key: 'hamama_pay',
        label: 'حمامة Pay',
        icon: '🐦',
        disabled: !walletSufficient,
        hint: !walletSufficient
          ? 'رصيدك مش كافي — اشحن المحفظة الأول'
          : `رصيدك: ${walletAvailable.toFixed(2)} ج.م`,
      },
      { key: 'card', label: 'بطاقة بنكية / ميزة', icon: '💳' },
      { key: 'international_card', label: 'بطاقة دولية (Visa / Mastercard)', icon: '🌐' },
    ]

    return (
      <View style={styles.stepContainer}>
        <Text style={styles.stepTitle}>اختار طريقة الدفع</Text>

        {paymentOptions.map((option) => {
          const isSelected = paymentMethod === option.key
          const isDisabled = !!option.disabled
          return (
            <TouchableOpacity
              key={option.key}
              style={[
                styles.paymentCard,
                isSelected && styles.paymentCardSelected,
                isDisabled && styles.paymentCardDisabled,
              ]}
              onPress={() => {
                if (isDisabled) {
                  // Story 12.6: Tap on disabled Hamama Pay — deep link to wallet top-up
                  if (option.key === 'hamama_pay') {
                    router.push('/(home)/profile' as never) // wallet screen accessible from profile
                  }
                  return
                }
                setPaymentMethod(option.key)
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected, disabled: isDisabled }}
              accessibilityLabel={option.label}
            >
              <Text style={[styles.paymentIcon, isDisabled && { opacity: 0.4 }]}>{option.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.paymentLabel, isSelected && styles.paymentLabelSelected, isDisabled && styles.paymentLabelDisabled]}>
                  {option.label}
                </Text>
                {option.hint ? (
                  <Text style={[styles.paymentHint, isDisabled && styles.paymentHintInsufficient]}>
                    {option.hint}
                  </Text>
                ) : null}
              </View>
              {!isDisabled && (
                <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>
                  {isSelected && <View style={styles.radioInner} />}
                </View>
              )}
            </TouchableOpacity>
          )
        })}

        {/* Story 12.6: Race-condition error toast */}
        {walletRaceError && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>الرصيد اتغير — اختر طريقة دفع تانية</Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.primaryButton, paymentMethod === ('hamama_pay' as PaymentMethodOption) && !walletSufficient && styles.primaryButtonDisabled]}
          onPress={handleConfirmPayment}
          disabled={paymentMethod === ('hamama_pay' as PaymentMethodOption) && !walletSufficient}
          accessibilityRole="button"
          accessibilityLabel="التالي"
        >
          <Text style={styles.primaryButtonText}>التالي</Text>
        </TouchableOpacity>
      </View>
    )
  }

  // ─── Step 3: Order Summary & Confirm ────────────────────────────────────────

  function renderStep3() {
    return (
      <ScrollView style={styles.stepContainer} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.stepTitle}>ملخص الطلب</Text>

        {/* Cart items grouped by merchant (read-only) */}
        <MultiShopCartSummary />

        {/* Delivery fee — AC3: Show 0 EGP with crossed-out original for subscribers */}
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>التوصيل:</Text>
          {hasSubscription && !isFirstOrder ? (
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Text style={[styles.summaryValue, { textDecorationLine: 'line-through', color: '#aaa' }]}>
                {DELIVERY_FEE_EGP.toFixed(2)} ج.م
              </Text>
              <Text style={[styles.summaryValue, { color: '#16a34a', fontWeight: '700' }]}>
                مجاناً ✨
              </Text>
            </View>
          ) : (
            <Text style={styles.summaryValue}>
              {isFirstOrder ? 'مجاناً 🎁' : `${DELIVERY_FEE_EGP.toFixed(2)} ج.م`}
            </Text>
          )}
        </View>

        {/* First-order coupon banner */}
        {isFirstOrder && (
          <View style={styles.couponBanner}>
            <Text style={styles.couponText}>🎁 أول طلب — التوصيل مجاناً!</Text>
          </View>
        )}

        {/* Story 11.1: Hamama Plus discount row — AC4 */}
        {showSubscriptionDiscount && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>خصم حمامة بلس (10%):</Text>
            <Text style={[styles.summaryValue, styles.discountValue]}>
              -{subscriptionDiscount10pct.toFixed(2)} ج.م ✨
            </Text>
          </View>
        )}

        {/* Story 7.3: Referral discount row */}
        {showReferralDiscount && pendingReferralCode ? (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>خصم الدعوة (كود: {pendingReferralCode}):</Text>
            <Text style={[styles.summaryValue, styles.discountValue]}>-{REFERRAL_DISCOUNT_EGP.toFixed(2)} ج.م 🎁</Text>
          </View>
        ) : null}

        {/* Story 11.4: Loyalty points toggle — visible if balance ≥ 10 */}
        {loyaltyPointsBalance >= 10 && (
          <View style={styles.loyaltyToggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.loyaltyToggleLabel}>🐦 استخدم بوينتسك ({loyaltyPointsBalance} بوينت)</Text>
              {redeemLoyaltyPoints && loyaltyRedemptionAmount > 0 && !showLoyaltyDiscount && (
                <Text style={styles.loyaltyToggleHint}>خصم آخر أحسن — الخصم ده مش هيتطبق</Text>
              )}
            </View>
            <TouchableOpacity
              onPress={() => setRedeemLoyaltyPoints((v) => !v)}
              style={[styles.loyaltyToggleBtn, redeemLoyaltyPoints && styles.loyaltyToggleBtnActive]}
              accessibilityRole="switch"
              accessibilityState={{ checked: redeemLoyaltyPoints }}
              accessibilityLabel="استخدم حمامة بوينتس"
            >
              <Text style={styles.loyaltyToggleBtnText}>{redeemLoyaltyPoints ? 'شغّال' : 'مطفي'}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Story 11.4: Loyalty discount row (only when it wins) */}
        {showLoyaltyDiscount && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>خصم حمامة بوينتس:</Text>
            <Text style={[styles.summaryValue, styles.discountValue]}>-{loyaltyRedemptionAmount.toFixed(2)} ج.م 🐦</Text>
          </View>
        )}

        {/* Grand total */}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>الإجمالي:</Text>
          <Text style={styles.totalAmount}>{displayGrandTotal.toFixed(2)} ج.م</Text>
        </View>

        {/* Failed delivery policy — AC1, AC5: dynamic accordion with offline cache */}
        <PolicyAccordion policyKey="failed_delivery_policy" />

        {/* Error banner — AC10 */}
        {orderError && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>فشل إرسال الطلب — جرّب تاني</Text>
          </View>
        )}

        {/* Story 11.2: Scheduled order CTA */}
        {scheduledResult ? (
          <View style={styles.scheduledBadge}>
            <Text style={styles.scheduledBadgeText}>
              ⏰ مجدول: {new Date(scheduledResult.scheduledFor).toLocaleString('ar-EG', {
                weekday: 'short', month: 'short', day: 'numeric',
                hour: '2-digit', minute: '2-digit',
              })}
              {scheduledResult.isRecurring ? ' 🔄 كل أسبوع' : ''}
            </Text>
            <TouchableOpacity onPress={() => { setScheduledResult(null) }} accessibilityRole="button" accessibilityLabel="إلغاء الجدولة">
              <Text style={styles.scheduledBadgeCancel}>✕</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.scheduleButton}
            onPress={() => setShowSchedulePicker(true)}
            accessibilityRole="button"
            accessibilityLabel="جدوِل الطلب"
          >
            <Text style={styles.scheduleButtonText}>⏰ جدوِل الطلب</Text>
          </TouchableOpacity>
        )}

        {/* Confirm CTA — AC12 */}
        {scheduledResult ? (
          <TouchableOpacity
            style={[styles.primaryButton, isSchedulePending && styles.primaryButtonDisabled]}
            onPress={handleSubmitScheduledOrder}
            disabled={isSchedulePending}
            accessibilityRole="button"
            accessibilityLabel="تأكيد الجدولة"
          >
            {isSchedulePending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>تأكيد الجدولة</Text>
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.primaryButton, isPending && styles.primaryButtonDisabled]}
            onPress={handleSubmitOrder}
            disabled={isPending}
            accessibilityRole="button"
            accessibilityLabel="تأكيد الطلب"
          >
            {isPending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>تأكيد الطلب</Text>
            )}
          </TouchableOpacity>
        )}

        {/* Story 11.2: Schedule picker modal */}
        <SchedulePickerModal
          visible={showSchedulePicker}
          onConfirm={handleScheduleConfirm}
          onCancel={() => setShowSchedulePicker(false)}
        />
      </ScrollView>
    )
  }

  // ─── Step Indicator ─────────────────────────────────────────────────────────

  const stepLabels = ['الموقع', 'الدفع', 'التأكيد']

  return (
    <View style={styles.container}>
      {/* Header with back button */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="رجوع"
        >
          <Text style={styles.backButtonText}>→</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>إتمام الطلب</Text>
      </View>

      {/* Step indicator */}
      <View style={styles.stepIndicator}>
        {stepLabels.map((label, index) => {
          const stepNum = (index + 1) as CheckoutStep
          const isActive = step === stepNum
          const isCompleted = step > stepNum
          return (
            <View key={label} style={styles.stepDot}>
              <View
                style={[
                  styles.dot,
                  isActive && styles.dotActive,
                  isCompleted && styles.dotCompleted,
                ]}
              >
                <Text
                  style={[
                    styles.dotText,
                    (isActive || isCompleted) && styles.dotTextActive,
                  ]}
                >
                  {isCompleted ? '✓' : stepNum}
                </Text>
              </View>
              <Text style={[styles.stepLabel, isActive && styles.stepLabelActive]}>
                {label}
              </Text>
            </View>
          )
        })}
      </View>

      {/* Step content */}
      {items.length === 0 ? (
        <View style={styles.centerContent}>
          <Text style={styles.noAddressText}>السلة فاضية</Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => router.replace('/(home)/cart' as never)}
            accessibilityRole="button"
            accessibilityLabel="العودة للسلة"
          >
            <Text style={styles.primaryButtonText}>العودة للسلة</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {step === 1 && renderStep1()}
          {step === 2 && renderStep2()}
          {step === 3 && renderStep3()}
        </>
      )}

      {/* Digital Payment Processing Overlay — Story 4.3 AC2/AC3 */}
      <PaymentProcessingOverlay
        visible={paymentOverlayVisible}
        status={paymentOverlayStatus}
        maxRetries={3}
        onCancel={handleCancelPayment}
        onRetryPaymentMethod={handleCancelPayment}
      />
    </View>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: 48,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  backButton: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButtonText: {
    fontSize: 24,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    textAlign: 'center',
    marginEnd: 48, // Balance the back button
  },
  stepIndicator: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.md,
    gap: spacing.xl,
  },
  stepDot: {
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceVariant,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dotActive: {
    backgroundColor: colors.terracottaGold,
  },
  dotCompleted: {
    backgroundColor: colors.terracottaGold,
  },
  dotText: {
    fontSize: 14,
    fontFamily: 'Tajawal-Medium',
    color: colors.textSecondary,
  },
  dotTextActive: {
    color: '#fff',
  },
  stepLabel: {
    fontSize: 12,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
  },
  stepLabelActive: {
    color: colors.terracottaGold,
    fontFamily: 'Tajawal-Bold',
  },
  stepContainer: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  scrollContent: {
    paddingBottom: spacing.xxl,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  stepTitle: {
    fontSize: 18,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    marginBottom: spacing.md,
    textAlign: 'right',
  },

  // Step 1 — Location
  // Corporate account toggle — Story 12.4
  corporateToggleCard: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#6366F1',
  },
  corporateToggleIcon: {
    fontSize: 24,
    marginStart: spacing.sm,
  },
  corporateToggleTexts: {
    flex: 1,
    marginHorizontal: spacing.sm,
  },
  corporateToggleTitle: {
    fontSize: 15,
    fontFamily: 'Tajawal-Bold',
    color: '#4338CA',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  corporateToggleSub: {
    fontSize: 12,
    fontFamily: 'Tajawal-Regular',
    color: '#6366F1',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  corporateToggleArrow: {
    fontSize: 20,
    color: '#6366F1',
  },
  miniMap: {
    backgroundColor: colors.surfaceVariant,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  miniMapPin: {
    fontSize: 48,
  },
  miniMapCoords: {
    fontSize: 12,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    marginTop: 8,
  },
  addressCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.outline,
  },
  addressLabel: {
    fontSize: 16,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    textAlign: 'right',
  },
  addressNeighborhood: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    marginTop: 4,
  },
  noAddressText: {
    fontSize: 16,
    fontFamily: 'Tajawal-Medium',
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  changeLink: {
    alignSelf: 'flex-end',
    marginBottom: spacing.lg,
  },
  changeLinkText: {
    fontSize: 14,
    fontFamily: 'Tajawal-Medium',
    color: colors.terracottaGold,
    textDecorationLine: 'underline',
  },

  // Step 2 — Payment
  paymentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 2,
    borderColor: colors.outline,
    minHeight: 64,
  },
  paymentCardSelected: {
    borderColor: colors.terracottaGold,
    backgroundColor: colors.terracottaGold + '10',
  },
  paymentCardDisabled: {
    opacity: 0.6,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
  },
  paymentIcon: {
    fontSize: 28,
    marginEnd: spacing.md,
  },
  paymentLabel: {
    fontSize: 16,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    textAlign: 'right',
  },
  paymentLabelSelected: {
    color: colors.terracottaGold,
  },
  paymentLabelDisabled: {
    color: colors.textSecondary,
  },
  paymentHint: {
    fontSize: 12,
    fontFamily: 'Tajawal-Regular',
    color: '#16a34a',
    textAlign: 'right',
    marginTop: 2,
  },
  paymentHintInsufficient: {
    color: '#b45309',
  },
  radioOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.outline,
    justifyContent: 'center',
    alignItems: 'center',
    marginStart: spacing.sm,
  },
  radioOuterSelected: {
    borderColor: colors.terracottaGold,
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.terracottaGold,
  },

  // Step 3 — Summary
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.outline,
    marginTop: spacing.sm,
  },
  summaryLabel: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
  },
  summaryValue: {
    fontSize: 14,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
  },
  couponBanner: {
    backgroundColor: colors.terracottaGold + '15',
    borderRadius: 8,
    padding: spacing.sm,
    marginVertical: spacing.sm,
  },
  couponText: {
    fontSize: 14,
    fontFamily: 'Tajawal-Bold',
    color: colors.terracottaGold,
    textAlign: 'center',
  },
  discountValue: {
    color: colors.success ?? '#16a34a',
    fontFamily: 'Tajawal-Bold',
  },
  loyaltyToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#FFD54F',
    backgroundColor: '#FFFDE7',
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    marginVertical: spacing.xs,
  },
  loyaltyToggleLabel: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: '#F57F17',
  },
  loyaltyToggleHint: {
    fontSize: 11,
    fontFamily: 'Tajawal-Regular',
    color: '#aaa',
    marginTop: 2,
  },
  loyaltyToggleBtn: {
    backgroundColor: '#eee',
    borderRadius: 20,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    minWidth: 60,
    alignItems: 'center',
  },
  loyaltyToggleBtnActive: {
    backgroundColor: '#FFD54F',
  },
  loyaltyToggleBtnText: {
    fontSize: 13,
    fontFamily: 'Tajawal-Bold',
    color: '#333',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderTopWidth: 2,
    borderTopColor: colors.text,
    marginTop: spacing.sm,
  },
  totalLabel: {
    fontSize: 18,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
  },
  totalAmount: {
    fontSize: 20,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
  },
  policyText: {
    fontSize: 13,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    marginVertical: spacing.sm,
  },
  errorBanner: {
    backgroundColor: '#FDECEA',
    borderRadius: 8,
    padding: spacing.sm,
    marginVertical: spacing.sm,
  },
  errorText: {
    fontSize: 14,
    fontFamily: 'Tajawal-Medium',
    color: '#D32F2F',
    textAlign: 'center',
  },
  primaryButton: {
    backgroundColor: colors.terracottaGold,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
    minHeight: 56,
  },
  primaryButtonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    fontSize: 18,
    fontFamily: 'Tajawal-Bold',
    color: '#fff',
  },
  // Story 11.2 styles
  scheduleButton: {
    borderWidth: 1.5,
    borderColor: colors.terracottaGold,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  scheduleButtonText: {
    fontSize: 16,
    fontFamily: 'Tajawal-Medium',
    color: colors.terracottaGold,
  },
  scheduledBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFF3E0',
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.terracottaGold,
  },
  scheduledBadgeText: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.text,
    flex: 1,
    textAlign: 'right',
  },
  scheduledBadgeCancel: {
    fontSize: 16,
    color: colors.textSecondary,
    paddingHorizontal: 6,
  },
})
