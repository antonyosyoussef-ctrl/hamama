/**
 * useCorporateAccounts tests — Story 12.4: B2B Corporate Catering Accounts
 *
 * Covers:
 *   - hasAccess is true when accounts list is non-empty
 *   - hasAccess is false when accounts list is empty
 *   - isLoading is true during fetch
 *   - error is surfaced when API throws
 */

import { renderHook, waitFor } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import { useCorporateAccounts } from '../useCorporateAccounts'
import type { CorporateAccount } from '@hamama/shared-types'

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('firebase/auth', () => ({
  getAuth: () => ({
    currentUser: { getIdToken: jest.fn().mockResolvedValue('mock-token') },
  }),
}))

const mockGetMyCorporateAccounts = jest.fn()

jest.mock('@hamama/api-client', () => ({
  getMyCorporateAccounts: (...args: unknown[]) => mockGetMyCorporateAccounts(...args),
}))

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeAccount(overrides: Partial<CorporateAccount> = {}): CorporateAccount {
  return {
    id: 'acct-1',
    companyName: 'شركة النور',
    officeAddress: '15 شارع الجمهورية',
    contactPhone: '01012345678',
    defaultNeighborhoodId: 'neigh-1',
    isActive: true,
    memberCount: 1,
    taxRef: null,
    billingRef: null,
    createdAt: '2025-01-01T00:00:00Z',
    limits: {
      perOrderBudgetEgp: 5000,
      maxLineQuantity: 50,
      blockedWindows: [],
    },
    ...overrides,
  }
}

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('useCorporateAccounts', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('hasAccess is true when API returns non-empty accounts', async () => {
    mockGetMyCorporateAccounts.mockResolvedValue({ accounts: [makeAccount()] })

    const { result } = renderHook(() => useCorporateAccounts(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.hasAccess).toBe(true)
    expect(result.current.accounts).toHaveLength(1)
    expect(result.current.accounts[0]!.companyName).toBe('شركة النور')
  })

  it('hasAccess is false when API returns empty accounts', async () => {
    mockGetMyCorporateAccounts.mockResolvedValue({ accounts: [] })

    const { result } = renderHook(() => useCorporateAccounts(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.hasAccess).toBe(false)
    expect(result.current.accounts).toHaveLength(0)
  })

  it('surfaces error when API throws', async () => {
    mockGetMyCorporateAccounts.mockRejectedValue(new Error('Network error'))

    const { result } = renderHook(() => useCorporateAccounts(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.error).toBeTruthy()
    expect(result.current.hasAccess).toBe(false)
  })

  it('returns isLoading true while fetch is pending', () => {
    mockGetMyCorporateAccounts.mockReturnValue(new Promise(() => {})) // never resolves

    const { result } = renderHook(() => useCorporateAccounts(), {
      wrapper: createWrapper(),
    })

    expect(result.current.isLoading).toBe(true)
  })
})
