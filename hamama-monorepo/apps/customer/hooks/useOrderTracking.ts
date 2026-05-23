/**
 * useOrderTracking — Story 4.5 AC3, AC4, AC5, AC8 + Story 15-1
 *
 * Provides live order tracking with:
 * - Polling every 30s via TanStack Query (always active — 3G fallback)
 * - Socket.IO subscription for instant updates (< 5s on status change)
 * - Story 15-1: listens for order:payment_failed event to show failure banner instantly
 *
 * Architecture: REST polling is the primary source of truth.
 * Socket.IO events trigger immediate cache invalidation for instant UI update.
 * If socket fails to connect, polling continues automatically as the fallback.
 */
import { useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { io, Socket } from 'socket.io-client'
import { getOrderTracking } from '@hamama/api-client'
import { ORDER_KEYS } from '../constants/query-keys'
import type { OrderTrackingResponse, OrderStatusChangedEvent, OrderPaymentFailedEvent } from '@hamama/shared-types'

const SOCKET_URL = (process.env['EXPO_PUBLIC_API_URL'] ?? 'http://localhost:3000/api/v1').replace('/api/v1', '')
const POLL_INTERVAL_MS = 30_000

export function useOrderTracking(orderId: string | undefined) {
  const queryClient = useQueryClient()
  const socketRef = useRef<Socket | null>(null)

  // ── Polling via TanStack Query ────────────────────────────────────────────
  const query = useQuery<OrderTrackingResponse>({
    queryKey: ORDER_KEYS.tracking(orderId ?? ''),
    queryFn: async () => {
      const user = getAuth().currentUser
      if (!user) throw new Error('Not authenticated')
      const idToken = await user.getIdToken()
      return getOrderTracking(idToken, orderId!)
    },
    enabled: !!orderId,
    refetchInterval: POLL_INTERVAL_MS,
    staleTime: 0,
  })

  // ── Socket.IO subscription ────────────────────────────────────────────────
  useEffect(() => {
    if (!orderId) return

    const socket = io(`${SOCKET_URL}/orders`, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 3,
      timeout: 5000,
    })
    socketRef.current = socket

    socket.on('connect', () => {
      socket.emit('join:order', { orderId })
    })

    socket.on('order:status_changed', (event: OrderStatusChangedEvent) => {
      if (event.orderId !== orderId) return
      // Invalidate cache → triggers immediate re-poll for fresh data
      void queryClient.invalidateQueries({ queryKey: ORDER_KEYS.tracking(orderId) })
    })

    // Story 15-1: payment failure event — invalidate immediately so banner shows
    socket.on('order:payment_failed', (event: OrderPaymentFailedEvent) => {
      if (event.orderId !== orderId) return
      void queryClient.invalidateQueries({ queryKey: ORDER_KEYS.tracking(orderId) })
    })

    socket.on('connect_error', () => {
      // Polling continues automatically — no user-facing error for socket failure
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [orderId, queryClient])

  return query
}
