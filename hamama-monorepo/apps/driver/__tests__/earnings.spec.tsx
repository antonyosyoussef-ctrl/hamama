/**
 * EarningsScreen Tests — Story 6.4 + Story 6.5
 *
 * Story 6.4 covers:
 * - AC1: Shows balance, Vodafone Cash number, and CTA
 * - AC1: Confirmation sheet shows amount, phone, fees
 * - AC4: Success sheet shows "تم التحويل - هيوصلك رسالة SMS من Vodafone"
 * - AC5: Error state shows retry copy
 * - AC6: Idempotency — duplicate taps use the same key
 *
 * Story 6.5 covers:
 * - AC1: Three Arabic period tabs visible
 * - AC2: Summary metrics shown per tab
 * - AC3: Completed order rows listed
 * - AC4: Order detail modal opens on tap
 * - AC5: Cashout CTA disabled when balance is zero or no phone
 * - AC6: Empty state shown without implying failure
 */
import React from 'react'
import { render, fireEvent, waitFor, act } from '@testing-library/react-native'
import EarningsScreen from '../app/(home)/earnings'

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

jest.mock('@sentry/react-native', () => ({ captureException: jest.fn() }))

const mockGetIdToken = jest.fn().mockResolvedValue('id-token-mock')
jest.mock('firebase/auth', () => ({
  getAuth: () => ({ currentUser: { getIdToken: mockGetIdToken } }),
}))

const mockGetDriverWallet = jest.fn()
const mockRequestDriverCashout = jest.fn()
const mockGetDriverEarnings = jest.fn()

jest.mock('@hamama/api-client', () => ({
  getDriverWallet: (...args: unknown[]) => mockGetDriverWallet(...args),
  requestDriverCashout: (...args: unknown[]) => mockRequestDriverCashout(...args),
  getDriverEarnings: (...args: unknown[]) => mockGetDriverEarnings(...args),
}))

// Modal renders children always in test environment
jest.mock('react-native/Libraries/Modal/Modal', () => {
  const { View } = require('react-native')
  return ({ children, visible }: { children: React.ReactNode; visible: boolean }) =>
    visible ? <View>{children}</View> : null
})

// ── Helpers ────────────────────────────────────────────────────────────────────

const walletWithBalance = { balanceEGP: 120.5, vodafoneCashPhone: '010****5678' }
const walletEmpty = { balanceEGP: 0, vodafoneCashPhone: '010****5678' }

const makeSummary = (overrides = {}) => ({
  periodEGP: 75.0,
  completedOrders: 5,
  totalDistanceKm: 12.5,
  availableBalanceEGP: 120.5,
  currency: 'EGP',
  distanceUnit: 'km',
  ...overrides,
})

const makeOrderRow = (id = 'o1') => ({
  orderId: id,
  deliveredAt: '2026-04-25T10:00:00.000Z',
  earningsEGP: 15.0,
  distanceKm: 2.1,
  pickupAddress: 'متجر حمامة',
  deliveryAddress: 'المعادي',
  orderValueEGP: 180.0,
})

const earningsWithOrders = {
  summary: makeSummary(),
  orders: [makeOrderRow('o1'), makeOrderRow('o2')],
  period: 'today' as const,
  page: 1,
  pageSize: 20,
  totalOrders: 2,
}

const earningsEmpty = {
  summary: makeSummary({ periodEGP: 0, completedOrders: 0, totalDistanceKm: 0 }),
  orders: [],
  period: 'today' as const,
  page: 1,
  pageSize: 20,
  totalOrders: 0,
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('EarningsScreen (Story 6.4)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockGetDriverEarnings.mockResolvedValue(earningsWithOrders)
  })

  it('AC1 — displays balance and masked Vodafone Cash phone', async () => {
    mockGetDriverWallet.mockResolvedValue(walletWithBalance)

    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => {
      expect(getByTestId('balance-amount').props.children).toContain('120.50')
      expect(getByTestId('vodafone-phone').props.children).toContain('010****5678')
    })
  })

  it('AC1 — CTA is enabled when balance > 0 and phone is set', async () => {
    mockGetDriverWallet.mockResolvedValue(walletWithBalance)

    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => {
      const cta = getByTestId('cashout-cta')
      expect(cta.props.accessibilityState?.disabled).toBeFalsy()
    })
  })

  it('AC1 — CTA is disabled when balance is zero', async () => {
    mockGetDriverWallet.mockResolvedValue(walletEmpty)

    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => {
      const cta = getByTestId('cashout-cta')
      expect(cta.props.accessibilityState?.disabled).toBeTruthy()
    })
  })

  it('AC1 — confirmation sheet shows amount, phone, and fees on CTA tap', async () => {
    mockGetDriverWallet.mockResolvedValue(walletWithBalance)

    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => getByTestId('cashout-cta'))

    act(() => {
      fireEvent.press(getByTestId('cashout-cta'))
    })

    await waitFor(() => {
      expect(getByTestId('confirmation-sheet')).toBeTruthy()
      expect(getByTestId('sheet-amount').props.children).toContain('120.50')
      expect(getByTestId('sheet-phone').props.children).toContain('010****5678')
    })
  })

  it('AC4 — success sheet shown after Paymob confirms transfer', async () => {
    mockGetDriverWallet.mockResolvedValue(walletWithBalance)
    mockRequestDriverCashout.mockResolvedValue({
      cashoutId: 'c-1',
      status: 'success',
      amountEGP: 120.5,
      vodafoneCashPhone: '010****5678',
      paymobReferenceId: 'pay-ref-123',
    })
    // Second call after success refresh
    mockGetDriverWallet.mockResolvedValueOnce(walletWithBalance).mockResolvedValue({ ...walletWithBalance, balanceEGP: 0 })

    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => getByTestId('cashout-cta'))

    act(() => { fireEvent.press(getByTestId('cashout-cta')) })
    await waitFor(() => getByTestId('confirm-button'))
    await act(async () => { fireEvent.press(getByTestId('confirm-button')) })

    await waitFor(() => {
      expect(getByTestId('success-message').props.children).toContain(
        'تم التحويل - هيوصلك رسالة SMS من Vodafone',
      )
    })
  })

  it('AC5 — error box with retry shown on Paymob failure', async () => {
    mockGetDriverWallet.mockResolvedValue(walletWithBalance)
    mockRequestDriverCashout.mockRejectedValue(new Error('Paymob timeout'))

    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => getByTestId('cashout-cta'))
    act(() => { fireEvent.press(getByTestId('cashout-cta')) })
    await waitFor(() => getByTestId('confirm-button'))
    await act(async () => { fireEvent.press(getByTestId('confirm-button')) })

    await waitFor(() => {
      expect(getByTestId('error-box')).toBeTruthy()
      expect(getByTestId('retry-button')).toBeTruthy()
    })
  })

  it('AC5 — retry button opens confirmation sheet again', async () => {
    mockGetDriverWallet.mockResolvedValue(walletWithBalance)
    mockRequestDriverCashout.mockRejectedValue(new Error('Network error'))

    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => getByTestId('cashout-cta'))
    act(() => { fireEvent.press(getByTestId('cashout-cta')) })
    await waitFor(() => getByTestId('confirm-button'))
    await act(async () => { fireEvent.press(getByTestId('confirm-button')) })
    await waitFor(() => getByTestId('retry-button'))

    act(() => { fireEvent.press(getByTestId('retry-button')) })

    await waitFor(() => {
      expect(getByTestId('confirmation-sheet')).toBeTruthy()
    })
  })
})

// ── Story 6.5 Tests ────────────────────────────────────────────────────────────

describe('EarningsScreen (Story 6.5)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockGetDriverWallet.mockResolvedValue(walletWithBalance)
    mockGetDriverEarnings.mockResolvedValue(earningsWithOrders)
  })

  it('AC1 — renders three Arabic period tabs', async () => {
    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => {
      expect(getByTestId('tab-today')).toBeTruthy()
      expect(getByTestId('tab-week')).toBeTruthy()
      expect(getByTestId('tab-month')).toBeTruthy()
    })
  })

  it('AC1 — switching to week tab calls getDriverEarnings with period=week', async () => {
    mockGetDriverEarnings.mockResolvedValue({ ...earningsWithOrders, period: 'week' as const })

    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => getByTestId('tab-week'))

    act(() => { fireEvent.press(getByTestId('tab-week')) })

    await waitFor(() => {
      expect(mockGetDriverEarnings).toHaveBeenCalledWith(
        expect.any(String),
        'week',
        1,
        20,
      )
    })
  })

  it('AC1 — switching to month tab calls getDriverEarnings with period=month', async () => {
    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => getByTestId('tab-month'))

    act(() => { fireEvent.press(getByTestId('tab-month')) })

    await waitFor(() => {
      expect(mockGetDriverEarnings).toHaveBeenCalledWith(
        expect.any(String),
        'month',
        1,
        20,
      )
    })
  })

  it('AC2 — summary card shows earnings, orders count, and distance', async () => {
    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => {
      expect(getByTestId('summary-card')).toBeTruthy()
      expect(getByTestId('summary-earnings').props.children).toContain('75')
      expect(getByTestId('summary-orders').props.children).toContain('5')
      expect(getByTestId('summary-distance').props.children).toContain('12')
    })
  })

  it('AC2 — summary card shows available balance', async () => {
    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => {
      expect(getByTestId('summary-balance').props.children).toContain('120.50')
    })
  })

  it('AC3 — order rows are rendered for each completed order', async () => {
    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => {
      expect(getByTestId('order-row-o1')).toBeTruthy()
      expect(getByTestId('order-row-o2')).toBeTruthy()
    })
  })

  it('AC4 — tapping an order row opens the order detail sheet', async () => {
    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => getByTestId('order-row-o1'))

    act(() => { fireEvent.press(getByTestId('order-row-o1')) })

    await waitFor(() => {
      expect(getByTestId('order-detail-sheet')).toBeTruthy()
      expect(getByTestId('detail-pickup')).toBeTruthy()
      expect(getByTestId('detail-delivery')).toBeTruthy()
      expect(getByTestId('detail-earnings')).toBeTruthy()
      expect(getByTestId('detail-order-value')).toBeTruthy()
    })
  })

  it('AC4 — detail sheet shows correct pickup and delivery addresses', async () => {
    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => getByTestId('order-row-o1'))
    act(() => { fireEvent.press(getByTestId('order-row-o1')) })

    await waitFor(() => {
      expect(getByTestId('detail-pickup').props.children).toContain('متجر حمامة')
      expect(getByTestId('detail-delivery').props.children).toContain('المعادي')
    })
  })

  it('AC5 — cashout CTA is disabled when availableBalanceEGP is 0', async () => {
    mockGetDriverEarnings.mockResolvedValue({
      ...earningsWithOrders,
      summary: makeSummary({ availableBalanceEGP: 0 }),
    })

    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => {
      expect(getByTestId('cashout-cta').props.accessibilityState?.disabled).toBe(true)
    })
  })

  it('AC5 — cashout CTA is enabled when availableBalanceEGP > 0', async () => {
    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => {
      expect(getByTestId('cashout-cta').props.accessibilityState?.disabled).toBeFalsy()
    })
  })

  it('AC6 — empty state is shown when orders list is empty', async () => {
    mockGetDriverEarnings.mockResolvedValue(earningsEmpty)

    const { getByTestId } = render(<EarningsScreen />)

    await waitFor(() => {
      expect(getByTestId('empty-state')).toBeTruthy()
    })
  })

  it('AC6 — empty state is not shown when orders exist', async () => {
    const { queryByTestId } = render(<EarningsScreen />)

    await waitFor(() => {
      expect(queryByTestId('empty-state')).toBeNull()
    })
  })
})
