/**
 * useLocationPush — Story 13-1: Real-time Driver GPS Map
 *
 * Watches the device GPS using expo-location and POSTs the driver's
 * current coordinates to POST /api/v1/driver/location every 5 s (or when
 * the position changes by ≥ 10 m, whichever comes first).
 *
 * Starts automatically when the hook mounts with an active orderId.
 * Stops cleanly when:
 *   - orderId is null / undefined (no active order)
 *   - orderStatus moves to 'delivered' or 'cancelled'
 *   - The component unmounts
 *
 * Location permission is requested on first call. If denied, the hook
 * silently aborts — the customer will see the "no GPS" skeleton state.
 *
 * NFR-05.1: Arabic error messages.
 */
import { useEffect, useRef, useCallback } from 'react'
import * as Location from 'expo-location'
import { getAuth } from 'firebase/auth'
import { pushDriverLocation } from '@hamama/api-client'
import type { OrderStatus } from '@hamama/shared-types'

interface UseLocationPushOptions {
  orderId: string | null | undefined
  orderStatus: OrderStatus | null | undefined
}

const ACTIVE_STATUSES: OrderStatus[] = ['picked_up']
const STOP_STATUSES: OrderStatus[] = ['delivered', 'cancelled']

export function useLocationPush({ orderId, orderStatus }: UseLocationPushOptions): void {
  const subscriptionRef = useRef<Location.LocationSubscription | null>(null)
  const isActiveRef = useRef(false)

  const stopWatching = useCallback(() => {
    if (subscriptionRef.current) {
      subscriptionRef.current.remove()
      subscriptionRef.current = null
    }
    isActiveRef.current = false
  }, [])

  const startWatching = useCallback(
    async (activeOrderId: string) => {
      if (isActiveRef.current) return

      // Request foreground location permission
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') {
        // Driver denied permission — silently abort; customer sees skeleton
        return
      }

      isActiveRef.current = true

      subscriptionRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 5_000, // push at most every 5 s
          distanceInterval: 10,  // or when moved ≥ 10 m
        },
        async (locationResult) => {
          const idToken = await getAuth().currentUser?.getIdToken()
          if (!idToken || !isActiveRef.current) return

          try {
            await pushDriverLocation(idToken, {
              orderId: activeOrderId,
              lat: locationResult.coords.latitude,
              lng: locationResult.coords.longitude,
            })
          } catch {
            // Non-fatal: network blip. Next interval will retry.
          }
        },
      )
    },
    [],
  )

  useEffect(() => {
    if (!orderId) {
      stopWatching()
      return
    }

    if (orderStatus && STOP_STATUSES.includes(orderStatus)) {
      stopWatching()
      return
    }

    if (orderStatus && ACTIVE_STATUSES.includes(orderStatus)) {
      void startWatching(orderId)
    }

    return () => {
      stopWatching()
    }
  }, [orderId, orderStatus, startWatching, stopWatching])
}
