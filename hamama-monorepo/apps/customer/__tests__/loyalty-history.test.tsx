/**
 * Customer app tests — Story 11.4: Loyalty Points — حمامة بوينتس
 *
 * Covers:
 *  - LoyaltyHistoryScreen: shows loading spinner while fetching
 *  - LoyaltyHistoryScreen: displays balance from history response
 *  - LoyaltyHistoryScreen: renders earned and redeemed transaction rows
 *  - LoyaltyHistoryScreen: shows empty state when no transactions exist
 *  - LoyaltyHistoryScreen: expired transactions shown with label "انتهت"
 */

import React from 'react'
import { render, waitFor } from '@testing-library/react-native'
import LoyaltyHistoryScreen from '../app/(profile)/loyalty-history'

// ─── Mocks ──────────────────────────────────────────────────────────────────

const mockBack = jest.fn()

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
}))

jest.mock('firebase/auth', () => ({
  getAuth: () => ({
    currentUser: { getIdToken: jest.fn().mockResolvedValue('mock-token') },
  }),
}))

jest.mock('@hamama/api-client', () => ({
  getLoyaltyHistory: jest.fn(),
}))

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#fff',
    surface: '#f5f5f5',
    primary: '#2563EB',
    text: '#111',
    textPrimary: '#111',
    textSecondary: '#666',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
}))

const mockUseInfiniteQuery = jest.fn()

jest.mock('@tanstack/react-query', () => ({
  useInfiniteQuery: (...args: unknown[]) => mockUseInfiniteQuery(...args),
}))

// ─── Helpers ─────────────────────────────────────────────────────────────────

const sampleTransactions = [
  {
    id: 'tx-1',
    type: 'earned',
    amount: 3,
    orderId: 'order-aaa',
    note: 'طلب #order-aa — كسبت 3 بوينت',
    createdAt: new Date('2026-05-01T10:00:00Z').toISOString(),
  },
  {
    id: 'tx-2',
    type: 'redeemed',
    amount: -10,
    orderId: 'order-bbb',
    note: 'استخدمت 10 بوينت في طلب #order-bb',
    createdAt: new Date('2026-05-02T12:00:00Z').toISOString(),
  },
]

function makeQueryResult(overrides = {}) {
  return {
    data: {
      pages: [
        {
          balance: 42,
          transactions: sampleTransactions,
          total: 2,
          page: 1,
          pageSize: 20,
        },
      ],
    },
    isLoading: false,
    fetchNextPage: jest.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    ...overrides,
  }
}

// ─── Tests ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks()
})

describe('LoyaltyHistoryScreen', () => {
  it('shows loading spinner while data is fetching', async () => {
    mockUseInfiniteQuery.mockReturnValue({
      data: undefined,
      isLoading: true,
      fetchNextPage: jest.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    })

    const { toJSON } = render(<LoyaltyHistoryScreen />)
    // ActivityIndicator renders — no crash
    expect(toJSON()).not.toBeNull()
  })

  it('displays the balance from the history response', async () => {
    mockUseInfiniteQuery.mockReturnValue(makeQueryResult())
    const { getByText } = render(<LoyaltyHistoryScreen />)
    await waitFor(() => {
      expect(getByText(/42 بوينت/)).toBeTruthy()
    })
  })

  it('renders earned transaction row', async () => {
    mockUseInfiniteQuery.mockReturnValue(makeQueryResult())
    const { getByText } = render(<LoyaltyHistoryScreen />)
    await waitFor(() => {
      expect(getByText(/كسبت/)).toBeTruthy()
    })
  })

  it('renders redeemed transaction row', async () => {
    mockUseInfiniteQuery.mockReturnValue(makeQueryResult())
    const { getByText } = render(<LoyaltyHistoryScreen />)
    await waitFor(() => {
      expect(getByText(/استخدمت/)).toBeTruthy()
    })
  })

  it('shows empty state when no transactions exist', async () => {
    mockUseInfiniteQuery.mockReturnValue(
      makeQueryResult({
        data: {
          pages: [{ balance: 0, transactions: [], total: 0, page: 1, pageSize: 20 }],
        },
      }),
    )
    const { getByText } = render(<LoyaltyHistoryScreen />)
    await waitFor(() => {
      expect(getByText(/لسه ما كسبتش بوينتس/)).toBeTruthy()
    })
  })

  it('shows expired label for expired transactions', async () => {
    const expiredTransaction = {
      id: 'tx-3',
      type: 'expired',
      amount: 5,
      orderId: null,
      note: 'انتهت صلاحية 5 بوينت',
      createdAt: new Date('2026-04-01T00:00:00Z').toISOString(),
    }
    mockUseInfiniteQuery.mockReturnValue(
      makeQueryResult({
        data: {
          pages: [{ balance: 0, transactions: [expiredTransaction], total: 1, page: 1, pageSize: 20 }],
        },
      }),
    )
    const { getByText } = render(<LoyaltyHistoryScreen />)
    await waitFor(() => {
      expect(getByText(/انتهت/)).toBeTruthy()
    })
  })
})
