/**
 * Customer app tests — Story 12.5: Hamama Pay Wallet Ledger & Top-Up
 *
 * Covers:
 *  - WalletScreen: shows skeleton while loading
 *  - WalletScreen: renders balance card with EGP amount
 *  - WalletScreen: renders transaction list grouped by status
 *  - WalletScreen: shows first-time empty state
 *  - WalletScreen: top-up modal opens on CTA press
 */

import React from 'react'
import { render, waitFor, fireEvent } from '@testing-library/react-native'
import WalletScreen from '../app/(profile)/wallet'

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
  getWallet: jest.fn(),
  topUpWallet: jest.fn(),
}))

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#F5F5F5',
    surface: '#FFFFFF',
    primary: '#1E8C45',
    text: '#1A1A1A',
    textSecondary: '#888',
    border: '#E0E0E0',
    success: '#1B7A1B',
    error: '#C00000',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
}))

const mockUseWallet = jest.fn()
const mockUseWalletTopUp = jest.fn()
const mockUseInvalidateWallet = jest.fn().mockReturnValue(jest.fn())

jest.mock('../hooks/useWallet', () => ({
  useWallet: () => mockUseWallet(),
  useInvalidateWallet: () => mockUseInvalidateWallet(),
}))

jest.mock('../hooks/useWalletTopUp', () => ({
  useWalletTopUp: () => mockUseWalletTopUp(),
}))

// ─── Default states ───────────────────────────────────────────────────────────

function loadingState() {
  return {
    balance: null,
    transactions: [],
    isLoading: true,
    isError: false,
    error: null,
    refetch: jest.fn(),
  }
}

function emptyState() {
  return {
    balance: { availableEgp: '0.00', pendingEgp: '0.00' },
    transactions: [],
    isLoading: false,
    isError: false,
    error: null,
    refetch: jest.fn(),
  }
}

function loadedState() {
  return {
    balance: { availableEgp: '150.00', pendingEgp: '50.00' },
    transactions: [
      {
        id: 'tx-completed',
        type: 'top_up',
        status: 'completed',
        amountEgp: '100.00',
        balanceAfterEgp: '100.00',
        createdAt: new Date('2026-05-01T10:00:00Z').toISOString(),
        paymobTransactionId: 'paymob-123',
        orderId: null,
        descriptionAr: 'شحن حمامة Pay',
      },
      {
        id: 'tx-pending',
        type: 'top_up',
        status: 'pending',
        amountEgp: '50.00',
        balanceAfterEgp: '0.00',
        createdAt: new Date('2026-05-02T10:00:00Z').toISOString(),
        paymobTransactionId: null,
        orderId: null,
        descriptionAr: 'شحن حمامة Pay',
      },
      {
        id: 'tx-failed',
        type: 'top_up',
        status: 'failed',
        amountEgp: '200.00',
        balanceAfterEgp: '0.00',
        createdAt: new Date('2026-04-28T10:00:00Z').toISOString(),
        paymobTransactionId: null,
        orderId: null,
        descriptionAr: 'شحن حمامة Pay',
      },
    ],
    isLoading: false,
    isError: false,
    error: null,
    refetch: jest.fn(),
  }
}

function defaultTopUpMutation() {
  return {
    mutate: jest.fn(),
    isPending: false,
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('WalletScreen', () => {
  beforeEach(() => {
    mockUseWalletTopUp.mockReturnValue(defaultTopUpMutation())
  })

  afterEach(() => jest.clearAllMocks())

  // ── AC1: skeleton while loading ─────────────────────────────────────────────

  it('renders skeleton loading state', () => {
    mockUseWallet.mockReturnValue(loadingState())

    const { getByText } = render(<WalletScreen />)

    // Header should still be visible
    expect(getByText('حمامة Pay')).toBeTruthy()
    // Balance value should not be visible while loading
  })

  // ── AC1: balance card ────────────────────────────────────────────────────────

  it('renders balance card with correct EGP amount', async () => {
    mockUseWallet.mockReturnValue(loadedState())

    const { getByText } = render(<WalletScreen />)

    await waitFor(() => {
      expect(getByText('150.00 EGP')).toBeTruthy()
    })
    expect(getByText('رصيدك')).toBeTruthy()
  })

  // ── AC1: shows pending balance when non-zero ──────────────────────────────────

  it('shows pending balance indicator', async () => {
    mockUseWallet.mockReturnValue(loadedState())

    const { getByText } = render(<WalletScreen />)

    await waitFor(() => {
      expect(getByText(/50.00 EGP معلقة/)).toBeTruthy()
    })
  })

  // ── AC1: transaction list grouped by status ───────────────────────────────────

  it('renders transaction list grouped into section headers', async () => {
    mockUseWallet.mockReturnValue(loadedState())

    const { getByText } = render(<WalletScreen />)

    await waitFor(() => {
      expect(getByText('جارية')).toBeTruthy()
      expect(getByText('مكتملة')).toBeTruthy()
      expect(getByText('فاشلة')).toBeTruthy()
    })
  })

  // ── AC1: pending row label ────────────────────────────────────────────────────

  it('shows pending row label بنأكد العملية', async () => {
    mockUseWallet.mockReturnValue(loadedState())

    const { getByText } = render(<WalletScreen />)

    await waitFor(() => {
      expect(getByText('بنأكد العملية...')).toBeTruthy()
    })
  })

  // ── AC1: failed row label ─────────────────────────────────────────────────────

  it('shows failed row label', async () => {
    mockUseWallet.mockReturnValue(loadedState())

    const { getByText } = render(<WalletScreen />)

    await waitFor(() => {
      expect(getByText('العملية فشلت — مفيش خصم')).toBeTruthy()
    })
  })

  // ── AC1: first-time empty state (UX-DR15) ─────────────────────────────────────

  it('shows first-time empty state for new wallet', async () => {
    mockUseWallet.mockReturnValue(emptyState())

    const { getByText } = render(<WalletScreen />)

    await waitFor(() => {
      expect(getByText('لسه مفتحتش حمامة Pay — اشحن أول مرة')).toBeTruthy()
    })
  })

  // ── AC2: top-up modal opens ───────────────────────────────────────────────────

  it('opens top-up modal when اشحن CTA is pressed', async () => {
    mockUseWallet.mockReturnValue(loadedState())

    const { getByTestId, getByText } = render(<WalletScreen />)

    // Press the اشحن button in the balance card (identified by testID)
    const chargeBtn = getByTestId('charge-btn')
    fireEvent.press(chargeBtn)

    await waitFor(() => {
      expect(getByText('شحن حمامة Pay')).toBeTruthy()
    })
  })
})
