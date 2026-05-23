/**
 * CardPaymentInternationalScreen — Story 14-1: International Card Payments (Visa/Mastercard)
 *
 * Embeds Paymob iframe in a WebView for international Visa/Mastercard card entry.
 * Detects payment outcome by intercepting Paymob redirect URLs.
 * Card data is NEVER stored on Hamama servers — PCI-DSS scope minimisation (NFR-02.4).
 * 3DS is handled transparently inside the WebView.
 *
 * Params (from router):
 *   - orderId: UUID of order with `international_card` paymentMethod
 */
import React, { useCallback, useRef, useState } from 'react'
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { WebView, type WebViewNavigation } from 'react-native-webview'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { initiateInternationalCardPayment } from '@hamama/api-client'

const PAYMOB_SUCCESS_SIGNAL = 'success=true'
const PAYMOB_FAILURE_SIGNAL = 'success=false'

export default function CardPaymentInternationalScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>()
  const router = useRouter()

  const [iframeUrl, setIframeUrl] = useState<string | null>(null)
  const [isLoadingUrl, setIsLoadingUrl] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<'success' | 'failed' | null>(null)
  const outcomeHandled = useRef(false)

  const fetchIframeUrl = useCallback(async () => {
    setIsLoadingUrl(true)
    setLoadError(null)
    try {
      const idToken = await getAuth().currentUser?.getIdToken()
      if (!idToken) throw new Error('No session')
      const data = await initiateInternationalCardPayment(idToken, orderId)
      setIframeUrl(data.iframeUrl)
    } catch {
      setLoadError('تعذر تحميل صفحة الدفع. حاول مرة أخرى.')
    } finally {
      setIsLoadingUrl(false)
    }
  }, [orderId])

  React.useEffect(() => {
    void fetchIframeUrl()
  }, [fetchIframeUrl])

  /** Detect payment outcome from Paymob redirect URL */
  const handleNavigationChange = useCallback(
    (navState: WebViewNavigation) => {
      if (outcomeHandled.current) return
      const url = navState.url ?? ''
      if (url.includes(PAYMOB_SUCCESS_SIGNAL)) {
        outcomeHandled.current = true
        setOutcome('success')
        setTimeout(() => {
          router.replace({
            pathname: '/(home)/order-confirmation',
            params: {
              orderId,
              etaMin: '20',
              etaMax: '35',
              firstOrder: 'false',
              paymentMethod: 'international_card',
              cashAmountDue: '',
            },
          } as never)
        }, 1200)
      } else if (url.includes(PAYMOB_FAILURE_SIGNAL)) {
        outcomeHandled.current = true
        setOutcome('failed')
      }
    },
    [orderId, router],
  )

  if (isLoadingUrl) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator testID="loading-indicator" size="large" color={colors.primary} />
        <Text style={styles.loadingText}>جاري التحميل...</Text>
      </View>
    )
  }

  if (loadError || !iframeUrl) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{loadError ?? 'خطأ غير متوقع'}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => { void fetchIframeUrl() }} accessibilityRole="button">
          <Text style={styles.retryBtnText}>إعادة المحاولة</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={() => router.back()}
          accessibilityRole="button"
        >
          <Text style={styles.cancelBtnText}>إلغاء</Text>
        </TouchableOpacity>
      </View>
    )
  }

  if (outcome === 'failed') {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>
          تم رفض البطاقة — جرب مرة أخرى أو استخدم طريقة دفع مختلفة
        </Text>
        <TouchableOpacity
          style={styles.retryBtn}
          onPress={() => {
            outcomeHandled.current = false
            setOutcome(null)
            void fetchIframeUrl()
          }}
          accessibilityRole="button"
        >
          <Text style={styles.retryBtnText}>حاول تاني</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={() => router.back()}
          accessibilityRole="button"
        >
          <Text style={styles.cancelBtnText}>اختر طريقة دفع أخرى</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>بطاقة دولية (Visa / Mastercard)</Text>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="رجوع">
          <Text style={styles.headerBack}>✕</Text>
        </TouchableOpacity>
      </View>
      <WebView
        testID="intl-card-webview"
        source={{ uri: iframeUrl }}
        style={styles.webview}
        onNavigationStateChange={handleNavigationChange}
        startInLoadingState
        javaScriptEnabled
        setSupportMultipleWindows={false}
        renderLoading={() => (
          <View style={styles.webviewLoading}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        )}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.outline ?? '#DDD',
  },
  headerTitle: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 18,
    color: colors.text ?? '#111',
  },
  headerBack: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 18,
    color: colors.textSecondary ?? '#666',
  },
  webview: { flex: 1 },
  webviewLoading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: spacing.xl,
  },
  loadingText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 14,
    color: colors.textSecondary ?? '#666',
    marginTop: spacing.sm,
  },
  errorText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 14,
    color: colors.error ?? '#C0392B',
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  retryBtn: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.primary,
    borderRadius: 8,
    marginBottom: spacing.sm,
  },
  retryBtnText: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  cancelBtn: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  cancelBtnText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 14,
    color: colors.primary,
  },
})
