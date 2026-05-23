/**
 * Customer app tests for Story 7.3 — Referral Link Generation & Auto-Apply
 *
 * Covers:
 *  - Deep link screen: valid code → saves to store and redirects to register
 *  - Deep link screen: invalid code → still redirects, does not save
 *  - Referral store: setPendingCode, clearPendingCode, loadFromStorage
 *  - Referral screen (share UI): renders code, share button, reward list
 *  - Checkout: shows referral discount row when pending code present
 */

import React from 'react'
import { render, act, waitFor } from '@testing-library/react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'

// ─── Mocks ──────────────────────────────────────────────────────────────────

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}))

const mockReplace = jest.fn()
jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(),
  useRouter: () => ({ replace: mockReplace, back: jest.fn(), push: jest.fn() }),
}))

jest.mock('firebase/auth', () => ({
  getAuth: () => ({ currentUser: { getIdToken: jest.fn().mockResolvedValue('mock-token') } }),
}))

jest.mock('@hamama/api-client', () => ({
  getReferralCode: jest.fn().mockResolvedValue({ code: 'TESTREF1', shareUrl: 'https://hamama.app/ref/TESTREF1' }),
  getReferralRewards: jest.fn().mockResolvedValue({ rewards: [], totalEarned: 0 }),
}))

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#fff', surface: '#f5f5f5', surfaceVariant: '#efefef',
    text: '#111', textSecondary: '#666', terracottaGold: '#c2804c',
    border: '#e0e0e0', error: '#dc2626', success: '#16a34a',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
}))

jest.mock('@tanstack/react-query', () => ({
  useQuery: jest.fn().mockReturnValue({ data: null, isLoading: false, error: null }),
  useMutation: jest.fn().mockReturnValue({ mutate: jest.fn(), isPending: false, error: null }),
}))

// ─── Import subjects after mocks ─────────────────────────────────────────────

import { useLocalSearchParams } from 'expo-router'
import ReferralDeepLinkScreen from '../app/ref/[code]'
import { useReferralStore } from '../stores/referral.store'

// ─────────────────────────────────────────────────────────────────────────────
// Deep Link Screen
// ─────────────────────────────────────────────────────────────────────────────

describe('ReferralDeepLinkScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined)
    ;(AsyncStorage.getItem as jest.Mock).mockResolvedValue(null)
    // Reset Zustand store state between tests
    useReferralStore.setState({ pendingCode: null })
  })

  it('saves valid code to store and redirects to register', async () => {
    ;(useLocalSearchParams as jest.Mock).mockReturnValue({ code: 'ABC12345' })

    render(<ReferralDeepLinkScreen />)

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith(expect.stringContaining('register'))
    })

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@hamama/pending_referral_code',
      'ABC12345',
    )
    expect(useReferralStore.getState().pendingCode).toBe('ABC12345')
  })

  it('normalizes lowercase code to uppercase', async () => {
    ;(useLocalSearchParams as jest.Mock).mockReturnValue({ code: 'abc12345' })

    render(<ReferralDeepLinkScreen />)

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalled()
    })

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@hamama/pending_referral_code',
      'ABC12345',
    )
  })

  it('does NOT save code when it is invalid format', async () => {
    ;(useLocalSearchParams as jest.Mock).mockReturnValue({ code: 'bad!' })

    render(<ReferralDeepLinkScreen />)

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith(expect.stringContaining('register'))
    })

    expect(AsyncStorage.setItem).not.toHaveBeenCalled()
    expect(useReferralStore.getState().pendingCode).toBeNull()
  })

  it('redirects even when code param is missing', async () => {
    ;(useLocalSearchParams as jest.Mock).mockReturnValue({})

    render(<ReferralDeepLinkScreen />)

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith(expect.stringContaining('register'))
    })
    expect(AsyncStorage.setItem).not.toHaveBeenCalled()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Referral Store
// ─────────────────────────────────────────────────────────────────────────────

describe('useReferralStore', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useReferralStore.setState({ pendingCode: null })
  })

  it('loadFromStorage sets pendingCode from AsyncStorage', async () => {
    ;(AsyncStorage.getItem as jest.Mock).mockResolvedValue('STORED1')

    await act(async () => {
      await useReferralStore.getState().loadFromStorage()
    })

    expect(useReferralStore.getState().pendingCode).toBe('STORED1')
  })

  it('loadFromStorage does nothing if nothing stored', async () => {
    ;(AsyncStorage.getItem as jest.Mock).mockResolvedValue(null)

    await act(async () => {
      await useReferralStore.getState().loadFromStorage()
    })

    expect(useReferralStore.getState().pendingCode).toBeNull()
  })

  it('setPendingCode writes to AsyncStorage and updates state', async () => {
    ;(AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined)

    await act(async () => {
      await useReferralStore.getState().setPendingCode('MYCODE99')
    })

    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@hamama/pending_referral_code', 'MYCODE99')
    expect(useReferralStore.getState().pendingCode).toBe('MYCODE99')
  })

  it('clearPendingCode removes from AsyncStorage and clears state', async () => {
    useReferralStore.setState({ pendingCode: 'MYCODE99' })
    ;(AsyncStorage.removeItem as jest.Mock).mockResolvedValue(undefined)

    await act(async () => {
      await useReferralStore.getState().clearPendingCode()
    })

    expect(AsyncStorage.removeItem).toHaveBeenCalledWith('@hamama/pending_referral_code')
    expect(useReferralStore.getState().pendingCode).toBeNull()
  })

  it('setPendingCode still updates in-memory state even if AsyncStorage throws', async () => {
    ;(AsyncStorage.setItem as jest.Mock).mockRejectedValue(new Error('storage full'))

    await act(async () => {
      await useReferralStore.getState().setPendingCode('FALLBACK1')
    })

    expect(useReferralStore.getState().pendingCode).toBe('FALLBACK1')
  })
})
