/**
 * Tests for DriverRouteCard — Story 6.1 AC4, AC5 | Story 6.2 AC1, AC2
 *
 * Covers:
 * - AC4: Renders all stops with merchant name, item count, and stop order
 * - AC5: Opens Google Maps deeplink on stop tap
 * - AC5: Falls back to Apple Maps when Google Maps unavailable
 * - AC5: Shows alert when merchant GPS coordinates are missing
 * - 6.2 AC1: Renders استلمت button per unconfirmed stop
 * - 6.2 AC1: Calls onConfirmPickup with merchantId when button pressed
 * - 6.2 AC1: Shows ActivityIndicator while pickup is loading
 * - 6.2 AC1: Confirmed stop shows checkmark and no CTA button
 * - 6.2 AC2: Progress counter renders correctly
 * - 6.2 AC1: Shows per-stop error message
 */
import React from 'react'
import { render, fireEvent, waitFor } from '@testing-library/react-native'
import { Linking, Alert } from 'react-native'
import { DriverRouteCard } from '../components/DriverRouteCard'
import type { DriverRoute } from '@hamama/shared-types'

// Mock @hamama/ui
jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#ffffff',
    text: '#111827',
    textSecondary: '#6b7280',
    primary: '#2563eb',
    border: '#e5e7eb',
    surface: '#f5f5f5',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
}))

const makeRoute = (overrides: Partial<DriverRoute> = {}): DriverRoute => ({
  orderId: 'order-1',
  stops: [
    { stopOrder: 1, merchantId: 'm1', merchantName: 'محل النور', itemCount: 2, distanceKm: 1.2, lat: 30.04, lng: 31.23, pickupStatus: 'pending' },
    { stopOrder: 2, merchantId: 'm2', merchantName: 'بقالة السعادة', itemCount: 1, distanceKm: 0, lat: null, lng: null, pickupStatus: 'pending' },
  ],
  neighborhoodId: 'nbr-1',
  estimatedEarningsEGP: 15,
  ...overrides,
})

// ─── Story 6.1 Tests ──────────────────────────────────────────────────────────

describe('DriverRouteCard (Story 6.1 AC4, AC5)', () => {
  beforeEach(() => {
    jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(false)
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('renders all stops with merchant name and item count', () => {
    const { getByText } = render(<DriverRouteCard route={makeRoute()} />)

    expect(getByText('محل النور')).toBeTruthy()
    expect(getByText('بقالة السعادة')).toBeTruthy()
    expect(getByText('2 صنف · 1.2 كم')).toBeTruthy()
    expect(getByText('1 صنف')).toBeTruthy()
  })

  it('opens Google Maps when available for a stop with GPS', async () => {
    jest.spyOn(Linking, 'canOpenURL').mockImplementation(async (url) =>
      url.startsWith('comgooglemaps'),
    )

    const { getByAccessibilityLabel } = render(<DriverRouteCard route={makeRoute()} />)
    fireEvent.press(getByAccessibilityLabel('افتح الخريطة لـ محل النور'))

    await waitFor(() => {
      expect(Linking.openURL).toHaveBeenCalledWith(
        expect.stringContaining('comgooglemaps'),
      )
    })
  })

  it('falls back to Apple Maps when Google Maps is not installed', async () => {
    jest.spyOn(Linking, 'canOpenURL').mockImplementation(async (url) =>
      url.startsWith('maps://'),
    )

    const { getByAccessibilityLabel } = render(<DriverRouteCard route={makeRoute()} />)
    fireEvent.press(getByAccessibilityLabel('افتح الخريطة لـ محل النور'))

    await waitFor(() => {
      expect(Linking.openURL).toHaveBeenCalledWith(
        expect.stringContaining('maps://'),
      )
    })
  })

  it('shows alert when stop has no GPS coordinates', async () => {
    const { getByAccessibilityLabel } = render(<DriverRouteCard route={makeRoute()} />)
    fireEvent.press(getByAccessibilityLabel('افتح الخريطة لـ بقالة السعادة'))

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'الموقع غير متاح',
        expect.stringContaining('بقالة السعادة'),
        expect.any(Array),
      )
    })
  })

  it('renders estimated earnings', () => {
    const { getByText } = render(<DriverRouteCard route={makeRoute()} />)
    expect(getByText('15 ج.م')).toBeTruthy()
  })
})

// ─── Story 6.2 Tests ─────────────────────────────────────────────────────────

describe('DriverRouteCard (Story 6.2 AC1, AC2)', () => {
  beforeEach(() => {
    jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(false)
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('renders استلمت button for each unconfirmed stop', () => {
    const { getAllByText } = render(
      <DriverRouteCard route={makeRoute()} onConfirmPickup={jest.fn().mockResolvedValue(undefined)} />,
    )
    expect(getAllByText('استلمت')).toHaveLength(2)
  })

  it('calls onConfirmPickup with correct merchantId when button pressed', () => {
    const onConfirmPickup = jest.fn().mockResolvedValue(undefined)
    const { getByAccessibilityLabel } = render(
      <DriverRouteCard route={makeRoute()} onConfirmPickup={onConfirmPickup} />,
    )
    fireEvent.press(getByAccessibilityLabel('استلمت من محل النور'))
    expect(onConfirmPickup).toHaveBeenCalledWith('m1')
  })

  it('shows ActivityIndicator while stop is loading', () => {
    const { queryAllByAccessibilityLabel, UNSAFE_queryAllByType } = render(
      <DriverRouteCard
        route={makeRoute()}
        onConfirmPickup={jest.fn().mockResolvedValue(undefined)}
        loadingMerchantIds={new Set(['m1'])}
      />,
    )
    // استلمت button for m1 replaced by ActivityIndicator
    const { ActivityIndicator } = require('react-native')
    expect(UNSAFE_queryAllByType(ActivityIndicator).length).toBeGreaterThan(0)
    // m2 still shows استلمت button
    expect(queryAllByAccessibilityLabel('استلمت من بقالة السعادة').length).toBeGreaterThan(0)
  })

  it('confirmed stop shows checkmark and does NOT render استلمت button', () => {
    const { getByText, queryByAccessibilityLabel } = render(
      <DriverRouteCard
        route={makeRoute()}
        onConfirmPickup={jest.fn().mockResolvedValue(undefined)}
        confirmedMerchantIds={new Set(['m1'])}
      />,
    )
    expect(getByText('✓')).toBeTruthy()
    expect(queryByAccessibilityLabel('استلمت من محل النور')).toBeNull()
  })

  it('displays per-stop error message', () => {
    const { getByText } = render(
      <DriverRouteCard
        route={makeRoute()}
        onConfirmPickup={jest.fn().mockResolvedValue(undefined)}
        stopErrors={{ m1: 'حصل خطأ في الاتصال' }}
      />,
    )
    expect(getByText('حصل خطأ في الاتصال')).toBeTruthy()
  })

  it('renders pickup progress counter correctly', () => {
    const { getByText } = render(
      <DriverRouteCard
        route={makeRoute()}
        confirmedMerchantIds={new Set(['m1'])}
      />,
    )
    expect(getByText('1/2 تم الاستلام')).toBeTruthy()
  })

  it('shows 0/N when no stops confirmed yet', () => {
    const { getByText } = render(<DriverRouteCard route={makeRoute()} />)
    expect(getByText('0/2 تم الاستلام')).toBeTruthy()
  })
})
