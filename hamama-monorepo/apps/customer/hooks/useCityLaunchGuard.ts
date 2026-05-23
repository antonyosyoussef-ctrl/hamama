/**
 * useCityLaunchGuard — Story 12.8 AC2
 *
 * Resolves city launch status after GPS coordinates are available.
 * Call once from the Home screen after neighbourhood has been set.
 *
 * - If lat/lng are null (location not yet confirmed), does nothing.
 * - Calls GET /api/v1/cities/by-gps and stores the result in locationStore.
 * - Returns { isPreLaunch, isSoftLaunch, cityNameAr } for conditional UI.
 */
import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getCityByGps } from '@hamama/api-client'
import { useLocationStore } from '../stores/location.store'

interface CityLaunchGuardResult {
  /** True when cityLaunchStatus is 'unlaunched' or 'soft_launch' */
  isPreLaunch: boolean
  /** True when cityLaunchStatus is 'soft_launch' specifically */
  isSoftLaunch: boolean
  /** Arabic city name for display in pre-launch screen */
  cityNameAr: string | null
  /** Whether the city status has been determined */
  resolved: boolean
}

export function useCityLaunchGuard(): CityLaunchGuardResult {
  const lat = useLocationStore((s) => s.lat)
  const lng = useLocationStore((s) => s.lng)
  const storedStatus = useLocationStore((s) => s.cityLaunchStatus)
  const storedNameAr = useLocationStore((s) => s.cityNameAr)
  const setCity = useLocationStore((s) => s.setCity)

  const { data } = useQuery({
    queryKey: ['city-by-gps', lat, lng],
    queryFn: () => getCityByGps(lat!, lng!),
    enabled: lat !== null && lng !== null,
    staleTime: 5 * 60 * 1000, // 5 min — re-check when stale
    retry: 1,
  })

  useEffect(() => {
    if (data) {
      setCity({
        cityId: data.cityId,
        cityNameAr: data.cityNameAr,
        launchStatus: data.launchStatus,
      })
    }
  }, [data, setCity])

  const status = data?.launchStatus ?? storedStatus
  const nameAr = data?.cityNameAr ?? storedNameAr

  return {
    isPreLaunch: status === 'unlaunched' || status === 'soft_launch',
    isSoftLaunch: status === 'soft_launch',
    cityNameAr: nameAr,
    resolved: status !== null,
  }
}
