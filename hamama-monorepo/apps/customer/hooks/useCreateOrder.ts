/**
 * useCreateOrder — Story 4.1 AC2/AC10
 *
 * TanStack Query mutation hook for creating a new order.
 * Handles success (cart clear, navigation) and error (Sentry, inline banner).
 */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { getAuth } from 'firebase/auth'
import { Platform, ToastAndroid, Alert } from 'react-native'
import * as Sentry from '@sentry/react-native'
import { createOrder } from '@hamama/api-client'
import { useCartStore } from '../stores/cart.store'
import { ORDER_KEYS } from '../constants/query-keys'
import type { CreateOrderRequest, CreateOrderResponse } from '@hamama/shared-types'

export function useCreateOrder() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const clearCart = useCartStore((s) => s.clear)

  return useMutation<CreateOrderResponse, Error, CreateOrderRequest>({
    mutationFn: async (payload) => {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) throw new Error('Not authenticated')
      const idToken = await user.getIdToken()
      return createOrder(idToken, payload)
    },
    onSuccess: (data) => {
      // 1. Invalidate order queries (always)
      queryClient.invalidateQueries({ queryKey: ORDER_KEYS.all })

      // Story 11.5: Notify user if any flash deal expired before checkout
      if (data.flashDealExpiredProductIds && data.flashDealExpiredProductIds.length > 0) {
        const msg = 'انتهى العرض — السعر الأصلي طُبِّق'
        if (Platform.OS === 'android') {
          ToastAndroid.show(msg, ToastAndroid.LONG)
        } else {
          Alert.alert('', msg)
        }
      }

      // 2. For digital payments and hamama_pay: don't navigate — checkout.tsx handles it
      if (data.paymentMethod === 'vodafone_cash' || data.paymentMethod === 'instapay' || data.paymentMethod === 'hamama_pay') {
        return
      }

      // 3. COD: clear cart + navigate to confirmation immediately
      clearCart()
      router.replace({
        pathname: '/(home)/order-confirmation',
        params: {
          orderId: data.orderId,
          etaMin: String(data.estimatedDeliveryMinutes.min),
          etaMax: String(data.estimatedDeliveryMinutes.max),
          firstOrder: String(data.firstOrderCouponApplied),
          paymentMethod: data.paymentMethod,
          cashAmountDue: data.cashAmountDue != null ? String(data.cashAmountDue) : '',
        },
      } as never)
    },
    onError: (error) => {
      Sentry.captureException(error)
    },
  })
}
