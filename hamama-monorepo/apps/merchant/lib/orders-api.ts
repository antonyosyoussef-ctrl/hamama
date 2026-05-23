/**
 * Orders API — Story 5.2: Two-Button Merchant Interface
 *
 * Authenticated fetch functions for merchant order operations.
 * All requests attach Firebase ID token as Authorization: Bearer <token>.
 */
import { getAuth } from 'firebase/auth'
import type { MerchantOrder, OrderActionResponse } from '@hamama/shared-types'

const API_BASE = process.env['EXPO_PUBLIC_API_URL'] ?? 'http://localhost:3000/api/v1'

async function getIdToken(): Promise<string> {
  const auth = getAuth()
  const user = auth.currentUser
  if (!user) throw new Error('Not authenticated')
  return user.getIdToken()
}

async function authedFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const token = await getIdToken()
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options?.headers,
    },
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const err = new Error(body?.message ?? `HTTP ${res.status}`) as Error & { code?: string; status?: number }
    err.code = body?.code
    err.status = res.status
    throw err
  }
  return res.json() as Promise<T>
}

export async function fetchNewOrders(): Promise<MerchantOrder[]> {
  const res = await authedFetch<{ data: MerchantOrder[] }>('/merchant/orders/new')
  return res.data
}

export async function fetchReadyOrders(): Promise<MerchantOrder[]> {
  const res = await authedFetch<{ data: MerchantOrder[] }>('/merchant/orders/ready')
  return res.data
}

export async function acceptOrder(orderId: string): Promise<OrderActionResponse> {
  return authedFetch<OrderActionResponse>(`/orders/${orderId}/accept`, { method: 'POST' })
}

export async function markOrderReady(orderId: string): Promise<OrderActionResponse> {
  return authedFetch<OrderActionResponse>(`/orders/${orderId}/mark-ready`, { method: 'POST' })
}

export interface MerchantStatus {
  isActive: boolean
  consentGiven: boolean
}

/**
 * Fetch merchant activation and consent status.
 * Called after login to decide which screen to show.
 * Works for both pending and active merchants.
 */
export async function getMerchantStatus(): Promise<MerchantStatus> {
  const res = await authedFetch<{ data: MerchantStatus }>('/merchant/me/status')
  return res.data
}
