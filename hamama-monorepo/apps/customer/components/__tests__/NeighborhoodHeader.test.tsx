/**
 * Unit tests — NeighborhoodHeader component (Story 3.1)
 *
 * Tests three UI states:
 *   1. Loading — no neighborhoodId in store (shows skeleton)
 *   2. Loaded  — neighborhoodId + name + shop count in store
 *   3. Offline — loaded state but NetInfo reports disconnected
 */
import React from 'react'
import { render, screen } from '@testing-library/react-native'
import { act } from 'react'

// ─── Mocks ─────────────────────────────────────────────────────────────────

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}))

const mockNetInfoListener = jest.fn()
jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: (cb: (state: { isConnected: boolean }) => void) => {
    mockNetInfoListener.mockImplementation(cb)
    // Call immediately with online state
    cb({ isConnected: true })
    return jest.fn() // unsubscribe
  },
}))

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
}))

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#FDF6ED',
    text: '#2C1810',
    textSecondary: '#6B4C35',
    primary: '#C17D3C',
    surface: '#FFF3E0',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  SkeletonPlaceholder: ({ testID }: { testID?: string }) =>
    require('react-native').createElement(require('react-native').View, { testID: testID ?? 'skeleton' }),
}))

// ─── Store setup ────────────────────────────────────────────────────────────

import { useLocationStore } from '../../stores/location.store'
import { NeighborhoodHeader } from '../NeighborhoodHeader'

function seedStore(data: Parameters<typeof useLocationStore.getState>['length'] extends never ? never : {
  neighborhoodId: string | null
  neighborhoodName: string | null
  activeShopCount: number | null
  lat: number | null
  lng: number | null
}) {
  useLocationStore.setState(data)
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('NeighborhoodHeader', () => {
  beforeEach(() => {
    useLocationStore.setState({
      neighborhoodId: null,
      neighborhoodName: null,
      activeShopCount: null,
      lat: null,
      lng: null,
    })
  })

  describe('Loading state — no neighborhoodId', () => {
    it('renders without crashing when store is empty', () => {
      render(<NeighborhoodHeader />)
      // Should not throw; skeleton branch renders
      expect(screen.queryByText('الزمالك')).toBeNull()
    })
  })

  describe('Loaded state — neighborhood in store', () => {
    beforeEach(() => {
      act(() => {
        seedStore({
          neighborhoodId: 'nbh-001',
          neighborhoodName: 'الزمالك',
          activeShopCount: 8,
          lat: 30.0622,
          lng: 31.2233,
        })
      })
    })

    it('displays neighborhood name', () => {
      render(<NeighborhoodHeader />)
      expect(screen.getByText('الزمالك')).toBeTruthy()
    })

    it('displays shop count in non-compact mode', () => {
      render(<NeighborhoodHeader compact={false} />)
      expect(screen.getByText('8 محل')).toBeTruthy()
    })

    it('hides shop count in compact mode', () => {
      render(<NeighborhoodHeader compact />)
      expect(screen.queryByText('8 محل')).toBeNull()
    })
  })

  describe('Offline state', () => {
    beforeEach(() => {
      act(() => {
        seedStore({
          neighborhoodId: 'nbh-001',
          neighborhoodName: 'الزمالك',
          activeShopCount: 8,
          lat: 30.0622,
          lng: 31.2233,
        })
      })
    })

    it('shows offline icon when disconnected', () => {
      render(<NeighborhoodHeader />)
      // Simulate network drop
      act(() => {
        mockNetInfoListener({ isConnected: false })
      })
      expect(screen.getByLabelText('بدون إنترنت')).toBeTruthy()
    })
  })
})
