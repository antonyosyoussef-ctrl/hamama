/**
 * Order hooks — Story 5.2: Two-Button Merchant Interface
 *
 * React hooks for fetching new and ready orders with polling every 30 seconds.
 * Polling is per Story 5.2 spec — Socket.IO real-time alerts in Story 5.3.
 */
import { useState, useEffect, useCallback, useRef } from 'react'
import type { MerchantOrder } from '@hamama/shared-types'
import { fetchNewOrders, fetchReadyOrders } from './orders-api'

const POLL_INTERVAL_MS = 30_000

interface UseOrdersResult {
  orders: MerchantOrder[]
  count: number
  loading: boolean
  refresh: () => void
}

function useOrders(fetcher: () => Promise<MerchantOrder[]>): UseOrdersResult {
  const [orders, setOrders] = useState<MerchantOrder[]>([])
  const [loading, setLoading] = useState(true)
  const mountedRef = useRef(true)

  const load = useCallback(async () => {
    try {
      const data = await fetcher()
      if (mountedRef.current) setOrders(data)
    } catch {
      // Silently ignore network errors — will retry on next poll
    } finally {
      if (mountedRef.current) setLoading(false)
    }
  // fetcher reference is stable (module-level function) — no deps needed
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    mountedRef.current = true
    void load()

    const interval = setInterval(() => { void load() }, POLL_INTERVAL_MS)
    return () => {
      mountedRef.current = false
      clearInterval(interval)
    }
  }, [load])

  const refresh = useCallback(() => { void load() }, [load])

  return { orders, count: orders.length, loading, refresh }
}

export function useNewOrders(): UseOrdersResult {
  return useOrders(fetchNewOrders)
}

export function useReadyOrders(): UseOrdersResult {
  return useOrders(fetchReadyOrders)
}
