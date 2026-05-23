/**
 * useHamamaPlus — Story 11.1
 *
 * Fetches the customer's Hamama Plus subscription status from the backend.
 * Also provides mutations for subscribing and cancelling.
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import type {
  CustomerSubscriptionResponse,
  CustomerSubscriptionCheckoutResponse,
} from '@hamama/shared-types'

const API_BASE = process.env['EXPO_PUBLIC_API_URL'] ?? 'http://localhost:3000/api/v1'

async function getIdToken(): Promise<string> {
  const auth = getAuth()
  const user = auth.currentUser
  if (!user) throw new Error('Not authenticated')
  return user.getIdToken()
}

// ─── GET subscription status ─────────────────────────────────────────────────

async function fetchSubscription(): Promise<CustomerSubscriptionResponse> {
  const token = await getIdToken()
  const res = await fetch(`${API_BASE}/customer/subscription`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error('Failed to fetch subscription')
  const json = (await res.json()) as { data: CustomerSubscriptionResponse }
  return json.data
}

export function useHamamaPlus() {
  const query = useQuery<CustomerSubscriptionResponse, Error>({
    queryKey: ['hamama-plus-subscription'],
    queryFn: fetchSubscription,
    staleTime: 60_000, // 1 minute
  })

  return {
    subscription: query.data ?? null,
    isActive: query.data?.isActive ?? false,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  }
}

// ─── POST checkout (initiate Paymob payment) ─────────────────────────────────

async function initiateSubscriptionCheckout(): Promise<CustomerSubscriptionCheckoutResponse> {
  const token = await getIdToken()
  const res = await fetch(`${API_BASE}/customer/subscription/checkout`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  })
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string }
    throw new Error(body.message ?? 'فشل بدء الاشتراك')
  }
  const json = (await res.json()) as { data: CustomerSubscriptionCheckoutResponse }
  return json.data
}

export function useSubscriptionCheckout() {
  const queryClient = useQueryClient()
  return useMutation<CustomerSubscriptionCheckoutResponse, Error>({
    mutationFn: initiateSubscriptionCheckout,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['hamama-plus-subscription'] })
    },
  })
}

// ─── PATCH cancel ─────────────────────────────────────────────────────────────

async function cancelSubscription(): Promise<CustomerSubscriptionResponse> {
  const token = await getIdToken()
  const res = await fetch(`${API_BASE}/customer/subscription/cancel`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  })
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string }
    throw new Error(body.message ?? 'فشل إلغاء الاشتراك')
  }
  const json = (await res.json()) as { data: CustomerSubscriptionResponse }
  return json.data
}

export function useCancelSubscription() {
  const queryClient = useQueryClient()
  return useMutation<CustomerSubscriptionResponse, Error>({
    mutationFn: cancelSubscription,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['hamama-plus-subscription'] })
    },
  })
}
