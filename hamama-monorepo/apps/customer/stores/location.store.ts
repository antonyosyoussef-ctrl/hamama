/**
 * locationStore — Story 3.1 AC2/AC4
 *
 * Zustand store for the customer's active delivery location.
 * Persists to AsyncStorage so that location survives app restarts and
 * enables the NeighborhoodHeader offline state (AC2 offline fallback).
 *
 * State ownership: GPS/location state lives here (Zustand),
 * not in TanStack Query (which is memory-only and server-state focused).
 */
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { CityLaunchStatus } from '@hamama/shared-types'

export interface LocationState {
  /** UUID of the active neighborhood */
  neighborhoodId: string | null
  /** Arabic display name shown in NeighborhoodHeader */
  neighborhoodName: string | null
  /** Count of active shops in this neighborhood (null when not yet loaded) */
  activeShopCount: number | null
  /** Customer's GPS latitude */
  lat: number | null
  /** Customer's GPS longitude */
  lng: number | null

  // ─── Story 12.8: city launch gate ────────────────────────────────────────────
  /** UUID of the city resolved from GPS */
  cityId: string | null
  /** Arabic display name of the city */
  cityNameAr: string | null
  /** Launch status of the resolved city — null means not yet checked */
  cityLaunchStatus: CityLaunchStatus | null

  /**
   * Set the active neighborhood after GPS detection or manual selection.
   * AC2: Called after one-tap neighborhood confirmation.
   * AC4: Called after GPSLocationPicker pin confirmation.
   */
  setNeighborhood: (
    neighborhood: { id: string; displayNameAr: string; activeShopCount: number },
    lat: number,
    lng: number,
  ) => void

  /**
   * Story 12.8: Store the city resolved from GPS after calling getCityByGps.
   */
  setCity: (city: { cityId: string; cityNameAr: string; launchStatus: CityLaunchStatus }) => void

  /** Clear location state on logout */
  clear: () => void
}

export const useLocationStore = create<LocationState>()(
  persist(
    (set) => ({
      neighborhoodId: null,
      neighborhoodName: null,
      activeShopCount: null,
      lat: null,
      lng: null,
      cityId: null,
      cityNameAr: null,
      cityLaunchStatus: null,

      setCity: (city) =>
        set({
          cityId: city.cityId,
          cityNameAr: city.cityNameAr,
          cityLaunchStatus: city.launchStatus,
        }),

      setNeighborhood: (neighborhood, lat, lng) =>
        set({
          neighborhoodId: neighborhood.id,
          neighborhoodName: neighborhood.displayNameAr,
          activeShopCount: neighborhood.activeShopCount,
          lat,
          lng,
        }),

      clear: () =>
        set({
          neighborhoodId: null,
          neighborhoodName: null,
          activeShopCount: null,
          lat: null,
          lng: null,
          cityId: null,
          cityNameAr: null,
          cityLaunchStatus: null,
        }),
    }),
    {
      name: 'hamama_location',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
)
