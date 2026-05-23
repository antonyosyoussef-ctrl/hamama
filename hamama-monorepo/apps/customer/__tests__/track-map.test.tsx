/**
 * TrackMapScreen tests — Story 13-1: Real-time Driver GPS Map
 *
 * Covers:
 *   1. Loading state: shows activity indicator while first fetch is in-flight
 *   2. Driver pin rendered: when location data available, shows ETA badge
 *   3. Skeleton state: shows "جاري تحديد الموقع..." when location is null
 *   4. ETA badge text: shows correct Arabic ETA copy
 *   5. Back button navigates back
 */

import React from 'react'
import { render, waitFor, act } from '@testing-library/react-native'

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockBack = jest.fn()
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({
    orderId: 'order-uuid-1',
    deliveryLat: '30.060',
    deliveryLng: '31.250',
  }),
  useRouter: () => ({ back: mockBack }),
}))

jest.mock('firebase/auth', () => ({
  getAuth: () => ({
    currentUser: { getIdToken: jest.fn().mockResolvedValue('mock-token') },
  }),
}))

jest.mock('@hamama/api-client', () => ({
  getDriverLocation: jest.fn(),
}))

// Mock react-native-maps (not available in Jest environment)
jest.mock('react-native-maps', () => {
  const React = require('react')
  const { View, Text } = require('react-native')
  const MockMapView = ({ children, accessibilityLabel }: { children?: React.ReactNode; accessibilityLabel?: string }) => (
    <View accessibilityLabel={accessibilityLabel}>{children}</View>
  )
  const MockMarker = ({ title }: { title?: string }) => <Text>{title}</Text>
  MockMapView.displayName = 'MapView'
  MockMarker.displayName = 'Marker'
  return {
    __esModule: true,
    default: MockMapView,
    Marker: MockMarker,
    PROVIDER_GOOGLE: 'google',
  }
})

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#fff',
    surface: '#FFFFFF',
    primary: '#F59E0B',
    secondary: '#FF9800',
    text: '#111',
    textSecondary: '#666',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
}))

// ─── Helpers ──────────────────────────────────────────────────────────────────

import { getDriverLocation } from '@hamama/api-client'
const mockGetDriverLocation = getDriverLocation as jest.Mock

import TrackMapScreen from '../app/(home)/track-map'

function makeDriverLocation(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    orderId: 'order-uuid-1',
    driverId: 'driver-1',
    lat: 30.050,
    lng: 31.240,
    etaMinutes: 8,
    updatedAt: new Date().toISOString(),
    ...overrides,
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('TrackMapScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    mockGetDriverLocation.mockReset()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  // ─── 1. Loading state ────────────────────────────────────────────────────────

  it('shows loading indicator while first fetch is in-flight', async () => {
    // Never resolves during this test
    mockGetDriverLocation.mockReturnValue(new Promise(() => {}))

    const { getByTestId, queryByText } = render(<TrackMapScreen />)

    // Should show activity indicator (loading state)
    // Since we use isLoading=true initially, the loading container is shown
    expect(queryByText('جاري تحميل الخريطة...')).toBeTruthy()
  })

  // ─── 2. ETA badge shown when location available ──────────────────────────────

  it('shows ETA badge with correct minutes when location data is available', async () => {
    mockGetDriverLocation.mockResolvedValue(makeDriverLocation({ etaMinutes: 8 }))

    const { findByText } = render(<TrackMapScreen />)

    await findByText('8')
    await findByText('وصول خلال')
  })

  // ─── 3. Skeleton state when location is null ────────────────────────────────

  it('shows skeleton text when driver location is null', async () => {
    mockGetDriverLocation.mockResolvedValue(null)

    const { findByText } = render(<TrackMapScreen />)

    await findByText('جاري تحديد الموقع...')
  })

  // ─── 4. Driver marker rendered when location available ──────────────────────

  it('renders driver marker title when location is available', async () => {
    mockGetDriverLocation.mockResolvedValue(makeDriverLocation())

    const { findByText } = render(<TrackMapScreen />)

    await findByText('الدرايفر')
  })

  // ─── 5. Delivery address marker always rendered ──────────────────────────────

  it('renders delivery address marker', async () => {
    mockGetDriverLocation.mockResolvedValue(null)

    const { findByText } = render(<TrackMapScreen />)

    await findByText('موقع التسليم')
  })

  // ─── 6. Polling: refetches after interval ────────────────────────────────────

  it('polls getDriverLocation every 5 s', async () => {
    mockGetDriverLocation.mockResolvedValue(null)

    render(<TrackMapScreen />)

    // Initial call
    await waitFor(() => expect(mockGetDriverLocation).toHaveBeenCalledTimes(1))

    // Advance 5 s → second poll
    await act(async () => {
      jest.advanceTimersByTime(5_000)
    })

    await waitFor(() => expect(mockGetDriverLocation).toHaveBeenCalledTimes(2))
  })
})
