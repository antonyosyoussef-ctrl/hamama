/**
 * DriverProfileScreen Tests — Story 6.6 AC2
 *
 * - Badge is visible when tier is 'star'
 * - Badge is visible when tier is 'vip'
 * - Badge is NOT shown for standard driver
 * - Screen renders even when profile fetch fails
 */
import React from 'react'
import { render, waitFor } from '@testing-library/react-native'
import DriverProfileScreen from '../app/(home)/profile'

// ── Mocks ──────────────────────────────────────────────────────────────────────

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#ffffff',
    text: '#111827',
    textSecondary: '#6b7280',
    primary: '#2563eb',
    border: '#e5e7eb',
    error: '#dc2626',
    card: '#ffffff',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
}))

const mockGetIdToken = jest.fn().mockResolvedValue('id-token-mock')
jest.mock('firebase/auth', () => ({
  getAuth: () => ({ currentUser: { getIdToken: mockGetIdToken } }),
  signOut: jest.fn(),
}))

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: jest.fn() }),
}))

const mockGetDriverProfile = jest.fn()
jest.mock('@hamama/api-client', () => ({
  requestAccountDeletion: jest.fn(),
  getDriverProfile: (...args: unknown[]) => mockGetDriverProfile(...args),
}))

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('DriverProfileScreen — Star Driver Badge (Story 6.6 AC2)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('shows Star Driver badge when tier is star', async () => {
    mockGetDriverProfile.mockResolvedValue({
      tier: 'star',
      badge: { tier: 'star', label: 'سائق نجمة', isVisible: true },
    })

    const { getByLabelText } = render(<DriverProfileScreen />)

    await waitFor(() => {
      expect(getByLabelText('شارة سائق نجمة')).toBeTruthy()
    })
  })

  it('shows VIP badge when tier is vip', async () => {
    mockGetDriverProfile.mockResolvedValue({
      tier: 'vip',
      badge: { tier: 'vip', label: 'سائق VIP', isVisible: true },
    })

    const { getByLabelText } = render(<DriverProfileScreen />)

    await waitFor(() => {
      expect(getByLabelText('شارة سائق VIP')).toBeTruthy()
    })
  })

  it('does not show a badge for standard driver', async () => {
    mockGetDriverProfile.mockResolvedValue({
      tier: 'standard',
      badge: { tier: 'standard', label: '', isVisible: false },
    })

    const { queryByLabelText } = render(<DriverProfileScreen />)

    await waitFor(() => {
      expect(queryByLabelText(/شارة/)).toBeNull()
    })
  })

  it('renders successfully even when profile fetch fails', async () => {
    mockGetDriverProfile.mockRejectedValue(new Error('Network error'))

    const { getByText } = render(<DriverProfileScreen />)

    // Screen header should still show
    await waitFor(() => {
      expect(getByText('الملف الشخصي')).toBeTruthy()
    })
  })
})
