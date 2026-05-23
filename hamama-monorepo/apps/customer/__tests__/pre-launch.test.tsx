/**
 * Customer app tests — Story 12.8: Multi-City Expansion Controls
 *
 * Covers:
 *  - useCityLaunchGuard: returns isPreLaunch=true when city is unlaunched
 *  - useCityLaunchGuard: returns isPreLaunch=false when city is live
 *  - PreLaunchScreen: renders city-aware Arabic copy and waitlist form
 *  - PreLaunchScreen: hides form and shows success after waitlist signup
 */

import React from 'react'
import { render, fireEvent, waitFor, act } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react-hooks'

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
}))

jest.mock('@hamama/api-client', () => ({
  getCityByGps: jest.fn(),
  registerCityWaitlist: jest.fn(),
}))

jest.mock('../stores/location.store', () => {
  let state = {
    lat: 30.0444,
    lng: 31.2357,
    cityId: null as string | null,
    cityNameAr: null as string | null,
    cityLaunchStatus: null as string | null,
    setCity: jest.fn(),
  }
  return {
    useLocationStore: (selector: (s: typeof state) => unknown) => selector(state),
    __setState: (newState: Partial<typeof state>) => {
      state = { ...state, ...newState }
    },
  }
})

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#fff',
    surface: '#f5f5f5',
    primary: '#F59E0B',
    textPrimary: '#111',
    textSecondary: '#666',
    border: '#ddd',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
}))

// ─── Helpers ──────────────────────────────────────────────────────────────────

import { getCityByGps, registerCityWaitlist } from '@hamama/api-client'
const mockGetCityByGps = getCityByGps as jest.Mock
const mockRegisterWaitlist = registerCityWaitlist as jest.Mock

function wrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

// ─── useCityLaunchGuard tests ─────────────────────────────────────────────────

describe('useCityLaunchGuard — Story 12.8', () => {
  const { useCityLaunchGuard } = jest.requireActual('../hooks/useCityLaunchGuard') as {
    useCityLaunchGuard: () => { isPreLaunch: boolean; resolved: boolean; cityNameAr: string | null }
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('returns isPreLaunch=true when getCityByGps returns unlaunched status', async () => {
    mockGetCityByGps.mockResolvedValue({
      cityId: 'city-1',
      cityNameAr: 'الإسكندرية',
      launchStatus: 'unlaunched',
      nearestNeighborhoodId: null,
    })

    const { result, waitForNextUpdate } = renderHook(() => useCityLaunchGuard(), { wrapper })
    await waitForNextUpdate()

    expect(result.current.isPreLaunch).toBe(true)
    expect(result.current.cityNameAr).toBe('الإسكندرية')
  })

  it('returns isPreLaunch=false when getCityByGps returns live status', async () => {
    mockGetCityByGps.mockResolvedValue({
      cityId: 'city-2',
      cityNameAr: 'القاهرة الكبرى',
      launchStatus: 'live',
      nearestNeighborhoodId: 'n-1',
    })

    const { result, waitForNextUpdate } = renderHook(() => useCityLaunchGuard(), { wrapper })
    await waitForNextUpdate()

    expect(result.current.isPreLaunch).toBe(false)
  })

  it('returns isPreLaunch=true when getCityByGps returns soft_launch status', async () => {
    mockGetCityByGps.mockResolvedValue({
      cityId: 'city-3',
      cityNameAr: 'الجيزة',
      launchStatus: 'soft_launch',
      nearestNeighborhoodId: 'n-2',
    })

    const { result, waitForNextUpdate } = renderHook(() => useCityLaunchGuard(), { wrapper })
    await waitForNextUpdate()

    // soft_launch is also a pre-launch state (city gate shown to customer)
    expect(result.current.isPreLaunch).toBe(true)
  })
})

// ─── PreLaunchScreen tests ────────────────────────────────────────────────────

import PreLaunchScreen from '../app/(home)/pre-launch'

// Seed the store with city info before rendering
const { __setState } = jest.requireMock('../stores/location.store') as {
  __setState: (s: Record<string, unknown>) => void
}

describe('PreLaunchScreen — Story 12.8', () => {
  beforeEach(() => {
    __setState({
      cityId: 'city-1',
      cityNameAr: 'الإسكندرية',
      cityLaunchStatus: 'unlaunched',
    })
    jest.clearAllMocks()
  })

  function renderScreen() {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    return render(
      <QueryClientProvider client={queryClient}>
        <PreLaunchScreen />
      </QueryClientProvider>,
    )
  }

  it('shows city-aware Arabic heading with the city name', () => {
    const { getByText } = renderScreen()
    expect(getByText('لسه محمامة في الإسكندرية')).toBeTruthy()
  })

  it('renders the waitlist signup button', () => {
    const { getByAccessibilityLabel } = renderScreen()
    expect(getByAccessibilityLabel('سجلك في الانتظار')).toBeTruthy()
  })

  it('shows success message after joining waitlist', async () => {
    mockRegisterWaitlist.mockResolvedValue({
      waitlistId: 'ws-1',
      message: 'تم التسجيل',
    })

    const { getByAccessibilityLabel, getByText } = renderScreen()

    await act(async () => {
      fireEvent.press(getByAccessibilityLabel('سجلك في الانتظار'))
    })

    await waitFor(() => {
      expect(getByText(/اتسجلت/)).toBeTruthy()
    })
  })

  it('falls back to default label when cityNameAr is null', () => {
    __setState({ cityNameAr: null })
    const { getByText } = renderScreen()
    expect(getByText('لسه محمامة في مدينتك')).toBeTruthy()
  })
})
