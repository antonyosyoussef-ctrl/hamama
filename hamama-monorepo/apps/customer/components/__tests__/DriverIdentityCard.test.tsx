/**
 * DriverIdentityCard unit tests — Story 7.1 AC1/AC2/AC3
 *
 * Tests: full data rendering, default avatar (no photo), badge display,
 * masked call action (fallback alert), and standard-tier (no badge).
 */
import React from 'react'
import { render, fireEvent, waitFor } from '@testing-library/react-native'
import { Alert, Linking } from 'react-native'
import { DriverIdentityCard } from '../DriverIdentityCard'
import type { CustomerDriverIdentityCard } from '@hamama/shared-types'

// ── Mock @hamama/ui ───────────────────────────────────────────────────────────
jest.mock('@hamama/ui', () => ({
  lightColors: {
    primary: '#C17D3C',
    onPrimary: '#FFFFFF',
    background: '#FDF6ED',
    surface: '#FFF3E0',
    text: '#2C1810',
    textSecondary: '#6B4C35',
    error: '#C0392B',
    border: '#E8D5B7',
    disabled: '#F0E6D3',
    textDisabled: '#B5957A',
    success: '#3A7C52',
    secondary: '#5C6B3A',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
}))

// ── Fixtures ──────────────────────────────────────────────────────────────────

function makeStarDriver(overrides?: Partial<CustomerDriverIdentityCard>): CustomerDriverIdentityCard {
  return {
    driverId: 'driver-1',
    firstName: 'محمد',
    photoUrl: null,
    vehicleDescription: 'دراجة نارية بيضاء',
    rating: 4.7,
    tier: 'star',
    badge: { tier: 'star', label: 'سائق نجمة', isVisible: true },
    ...overrides,
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('DriverIdentityCard', () => {
  const mockOnCallPress = jest.fn()

  beforeEach(() => {
    mockOnCallPress.mockReset()
  })

  // ── AC1: Full identity card renders all fields ──────────────────────────────
  it('AC1: renders driver name', () => {
    const { getByText } = render(
      <DriverIdentityCard identity={makeStarDriver()} onCallPress={mockOnCallPress} />,
    )
    expect(getByText('محمد')).toBeTruthy()
  })

  it('AC1: renders vehicle description', () => {
    const { getByText } = render(
      <DriverIdentityCard identity={makeStarDriver()} onCallPress={mockOnCallPress} />,
    )
    expect(getByText('دراجة نارية بيضاء')).toBeTruthy()
  })

  it('AC1: renders Star badge', () => {
    const { getByText } = render(
      <DriverIdentityCard identity={makeStarDriver()} onCallPress={mockOnCallPress} />,
    )
    expect(getByText('سائق نجمة')).toBeTruthy()
  })

  it('AC1: renders VIP badge label for vip-tier driver', () => {
    const { getByText } = render(
      <DriverIdentityCard
        identity={makeStarDriver({
          tier: 'vip',
          badge: { tier: 'vip', label: 'سائق VIP', isVisible: true },
        })}
        onCallPress={mockOnCallPress}
      />,
    )
    expect(getByText('سائق VIP')).toBeTruthy()
  })

  it('does not render badge for standard-tier driver', () => {
    const { queryByText } = render(
      <DriverIdentityCard
        identity={makeStarDriver({ tier: 'standard', badge: null })}
        onCallPress={mockOnCallPress}
      />,
    )
    expect(queryByText('سائق نجمة')).toBeNull()
    expect(queryByText('سائق VIP')).toBeNull()
  })

  // ── AC3: Default avatar when no photo ──────────────────────────────────────
  it('AC3: renders default avatar with first initial when photoUrl is null', () => {
    const { getByLabelText } = render(
      <DriverIdentityCard
        identity={makeStarDriver({ photoUrl: null })}
        onCallPress={mockOnCallPress}
      />,
    )
    // accessibilityLabel on avatar contains the initial
    const avatar = getByLabelText(/أول حرف من اسم السائق/)
    expect(avatar).toBeTruthy()
  })

  it('AC3: default avatar initial is uppercase first char of firstName', () => {
    const { getByText } = render(
      <DriverIdentityCard
        identity={makeStarDriver({ firstName: 'علي', photoUrl: null })}
        onCallPress={mockOnCallPress}
      />,
    )
    // The initial '؟' test — Arabic initials are the first char
    const el = getByText('ع')
    expect(el).toBeTruthy()
  })

  it('AC3: falls back to default avatar when Image fires onError', () => {
    const identity = makeStarDriver({ photoUrl: 'https://example.com/photo.jpg' })
    const { UNSAFE_getByType, getByLabelText } = render(
      <DriverIdentityCard identity={identity} onCallPress={mockOnCallPress} />,
    )

    // Simulate image load error
    const { Image } = require('react-native')
    const img = UNSAFE_getByType(Image)
    fireEvent(img, 'error')

    // After error, default avatar should appear
    expect(getByLabelText(/أول حرف من اسم السائق/)).toBeTruthy()
  })

  // ── AC2: Call button action ────────────────────────────────────────────────
  it('AC2: renders the call button', () => {
    const { getByLabelText } = render(
      <DriverIdentityCard identity={makeStarDriver()} onCallPress={mockOnCallPress} />,
    )
    expect(getByLabelText('اتصل بالسائق')).toBeTruthy()
  })

  it('AC2: calls onCallPress when call button is tapped', () => {
    const { getByLabelText } = render(
      <DriverIdentityCard identity={makeStarDriver()} onCallPress={mockOnCallPress} />,
    )
    fireEvent.press(getByLabelText('اتصل بالسائق'))
    expect(mockOnCallPress).toHaveBeenCalledTimes(1)
  })

  it('AC2: call button is disabled while isCallLoading=true', () => {
    const { getByLabelText } = render(
      <DriverIdentityCard
        identity={makeStarDriver()}
        onCallPress={mockOnCallPress}
        isCallLoading
      />,
    )
    const btn = getByLabelText('اتصل بالسائق')
    fireEvent.press(btn)
    // Should not invoke callback when disabled
    expect(mockOnCallPress).not.toHaveBeenCalled()
  })

  // ── Rating renders ────────────────────────────────────────────────────────
  it('renders rating value when present', () => {
    const { getByText } = render(
      <DriverIdentityCard identity={makeStarDriver({ rating: 4.7 })} onCallPress={mockOnCallPress} />,
    )
    expect(getByText('4.7')).toBeTruthy()
  })

  it('does not render rating section when rating is null', () => {
    const { queryByText } = render(
      <DriverIdentityCard identity={makeStarDriver({ rating: null })} onCallPress={mockOnCallPress} />,
    )
    // No rating value text
    expect(queryByText(/^\d+\.\d+$/)).toBeNull()
  })
})
