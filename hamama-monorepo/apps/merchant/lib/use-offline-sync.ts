/**
 * useOfflineSync — Story 5.4: Offline Order Queue with Auto-Sync
 *
 * Monitors network connectivity and drives the offline queue sync worker.
 * On reconnect (or app foreground), processes all pending queued actions
 * via REST endpoints — never via Socket.IO.
 *
 * Conflict policy: last-state-wins. Orders older than 2 hours are discarded.
 */
import { useState, useEffect, useRef, useCallback } from 'react'
import { AppState, AppStateStatus } from 'react-native'
import NetInfo, { NetInfoState } from '@react-native-community/netinfo'
import * as Sentry from '@sentry/react-native'
import {
  listPending,
  markSynced,
  markFailed,
  discardExpired,
  getPendingCount,
} from './offline-order-queue'
import { acceptOrder } from './orders-api'

export type SyncState = 'idle' | 'offline' | 'syncing' | 'synced'

export interface UseOfflineSyncResult {
  isOnline: boolean
  syncState: SyncState
  pendingCount: number
  refreshPendingCount: () => void
}

/** Duration in ms to show "تمت المزامنة" banner before resetting to idle. */
const SYNCED_DISPLAY_MS = 3_000

export function useOfflineSync(onSyncComplete?: () => void): UseOfflineSyncResult {
  const [isOnline, setIsOnline] = useState(true)
  const [syncState, setSyncState] = useState<SyncState>('idle')
  const [pendingCount, setPendingCount] = useState(0)

  const syncingRef = useRef(false)
  const syncedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const refreshPendingCount = useCallback(() => {
    setPendingCount(getPendingCount())
  }, [])

  const runSync = useCallback(async () => {
    if (syncingRef.current) return
    syncingRef.current = true
    setSyncState('syncing')

    try {
      // Discard entries older than 2 hours; log to Sentry
      const discarded = discardExpired()
      if (discarded.length > 0) {
        Sentry.captureMessage('offline-queue: discarded expired entries', {
          level: 'warning',
          extra: {
            count: discarded.length,
            entries: discarded.map((e) => ({
              orderId: e.orderId,
              action: e.action,
              queuedAt: e.queuedAt,
            })),
          },
        })
      }

      const pending = listPending()

      for (const entry of pending) {
        try {
          // AC4: queued acceptances sync via REST — never via Socket.IO
          if (entry.action === 'accept') {
            await acceptOrder(entry.orderId)
          }
          markSynced(entry.id)
        } catch (err) {
          const error = err as Error & { status?: number }
          const errMsg = error.message ?? 'unknown error'

          // Conflict / not-found / forbidden: last-state-wins — discard with log
          if (
            error.status === 400 ||
            error.status === 403 ||
            error.status === 404
          ) {
            markFailed(entry.id, `conflict:${errMsg}`)
            Sentry.captureMessage('offline-queue: conflict on sync', {
              level: 'warning',
              extra: {
                orderId: entry.orderId,
                action: entry.action,
                httpStatus: error.status,
                error: errMsg,
              },
            })
          } else {
            // Transient error — mark failed so it can be retried next cycle
            markFailed(entry.id, errMsg)
          }
        }
      }

      refreshPendingCount()
      setSyncState('synced')
      onSyncComplete?.()

      // Brief "synced" display then back to idle
      if (syncedTimerRef.current) clearTimeout(syncedTimerRef.current)
      syncedTimerRef.current = setTimeout(() => {
        setSyncState('idle')
      }, SYNCED_DISPLAY_MS)
    } finally {
      syncingRef.current = false
    }
  }, [onSyncComplete, refreshPendingCount])

  // --- Connectivity listener ---
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
      const online =
        state.isConnected === true && state.isInternetReachable !== false
      setIsOnline(online)
      if (online) {
        void runSync()
      } else {
        setSyncState('offline')
        refreshPendingCount()
      }
    })

    // Fetch initial state
    void NetInfo.fetch().then((state: NetInfoState) => {
      const online =
        state.isConnected === true && state.isInternetReachable !== false
      setIsOnline(online)
      if (!online) setSyncState('offline')
      refreshPendingCount()
    })

    return () => {
      unsubscribe()
      if (syncedTimerRef.current) clearTimeout(syncedTimerRef.current)
    }
  }, [runSync, refreshPendingCount])

  // --- App foreground → trigger sync if online ---
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        void NetInfo.fetch().then((state: NetInfoState) => {
          if (state.isConnected === true && state.isInternetReachable !== false) {
            void runSync()
          }
        })
      }
    })
    return () => sub.remove()
  }, [runSync])

  // --- Initial pending count ---
  useEffect(() => {
    refreshPendingCount()
  }, [refreshPendingCount])

  return { isOnline, syncState, pendingCount, refreshPendingCount }
}
