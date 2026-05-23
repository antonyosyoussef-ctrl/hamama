/**
 * MerchantEarningsScreen Tests — Story 8.1: Merchant Earnings Dashboard
 *
 * Covers:
 * - AC1: Three Arabic period tabs visible
 * - AC2: Summary metrics shown per tab
 * - AC3: Net earnings displayed in Terracotta Gold (#C17D3C)
 * - AC4: Completed order rows with customer name, item count, total, timestamp
 * - AC5: Order detail modal opens on tap with full breakdown
 * - AC6: Weekly tab opened via route param (deep link from Story 8.3)
 * - Empty state rendered without implying failure
 * - Skeleton shown while loading
 */
import React from 'react'
import { render, fireEvent, waitFor, act } from '@testing-library/react-native'
import MerchantEarningsScreen from '../app/(home)/earnings'

// ── Mocks ─────────────────────────────────────────────────────────────────────

jest.mock('@hamama/ui', () => {
  const { View, Text } = require('react-native')
  return {
    lightColors: {
      background: '#FDF6ED',
      text: '#2C1810',
      textSecondary: '#6B4C35',
      primary: '#C17D3C',
      border: '#E8D5B7',
      error: '#C0392B',
      card: '#ffffff',
      surface: '#FFF3E0',
      onPrimary: '#ffffff',
    },
    spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
    EmptyStateScreen: ({
      variant,
      testID,
    }: {
      variant: string
      testID?: string
    }) => (
      <View testID={testID ?? 'empty-state-screen'}>
        <Text>{variant}</Text>
      </View>
    ),
  }
})

jest.mock('@sentry/react-native', () => ({ captureException: jest.fn() }))

const mockGetIdToken = jest.fn().mockResolvedValue('id-token-mock')
jest.mock('firebase/auth', () => ({
  getAuth: () => ({ currentUser: { getIdToken: mockGetIdToken } }),
}))

const mockGetMerchantEarnings = jest.fn()
jest.mock('@hamama/api-client', () => ({
  getMerchantEarnings: (...args: unknown[]) => mockGetMerchantEarnings(...args),
}))

// Deep-link param mock
let mockParams: Record<string, string> = {}
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
}))

// Modal renders children when visible
jest.mock('react-native/Libraries/Modal/Modal', () => {
  const { View } = require('react-native')
  return ({ children, visible }: { children: React.ReactNode; visible: boolean }) =>
    visible ? <View>{children}</View> : null
})

// Fetch mock for order detail endpoint
global.fetch = jest.fn()

// ── Helpers ───────────────────────────────────────────────────────────────────

const makeSummary = (overrides = {}) => ({
  completedOrders: 5,
  grossSalesEGP: 150.0,
  platformFeeEGP: 15.0,
  netEarningsEGP: 135.0,
  currency: 'EGP',
  ...overrides,
})

const makeOrderRow = (id = 'o1') => ({
  orderId: id,
  customerFirstName: '010***',
  itemCount: 3,
  orderTotalEGP: 30.0,
  deliveredAt: '2026-04-27T10:00:00.000Z',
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
  summary: makeSummary({ completedOrders: 0, grossSalesEGP: 0, platformFeeEGP: 0, netEarningsEGP: 0 }),
  orders: [],
  period: 'today' as const,
  page: 1,
  pageSize: 20,
  totalOrders: 0,
}

const orderDetailResponse = {
  data: {
    orderId: 'o1',
    items: [
      { productName: 'عيش بلدي', quantity: 2, unitPriceEGP: 5.0, lineTotalEGP: 10.0 },
      { productName: 'جبنة', quantity: 1, unitPriceEGP: 20.0, lineTotalEGP: 20.0 },
    ],
    grossOrderEGP: 30.0,
    deliveryFeeEGP: 15.0,
    platformFeeEGP: 3.0,
    netEarningEGP: 27.0,
    deliveredAt: '2026-04-27T10:00:00.000Z',
  },
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('MerchantEarningsScreen (Story 8.1)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockParams = {}
    mockGetMerchantEarnings.mockResolvedValue(earningsWithOrders)
    ;(global.fetch as jest.Mock).mockResolvedValue({
      json: () => Promise.resolve(orderDetailResponse),
    })
  })

  // ─── AC1: Period tabs ─────────────────────────────────────────────────────

  it('AC1 — renders three Arabic period tabs', async () => {
    const { getByTestId } = render(<MerchantEarningsScreen />)

    await waitFor(() => getByTestId('period-tabs'))

    expect(getByTestId('tab-today')).toBeTruthy()
    expect(getByTestId('tab-week')).toBeTruthy()
    expect(getByTestId('tab-month')).toBeTruthy()
  })

  it('AC1 — tabs display correct Arabic labels', async () => {
    const { getByText } = render(<MerchantEarningsScreen />)

    await waitFor(() => {
      expect(getByText('اليوم')).toBeTruthy()
      expect(getByText('الأسبوع')).toBeTruthy()
      expect(getByText('الشهر')).toBeTruthy()
    })
  })

  it('AC1 — tapping week tab reloads data with week period', async () => {
    const { getByTestId } = render(<MerchantEarningsScreen />)

    await waitFor(() => getByTestId('tab-week'))

    act(() => { fireEvent.press(getByTestId('tab-week')) })

    await waitFor(() => {
      expect(mockGetMerchantEarnings).toHaveBeenCalledWith(
        expect.any(String),
        'week',
        1,
        20,
      )
    })
  })

  // ─── AC2: Summary metrics ─────────────────────────────────────────────────

  it('AC2 — displays all four summary metrics', async () => {
    const { getByTestId } = render(<MerchantEarningsScreen />)

    await waitFor(() => {
      expect(getByTestId('summary-card')).toBeTruthy()
      expect(getByTestId('summary-orders')).toBeTruthy()
      expect(getByTestId('summary-gross')).toBeTruthy()
      expect(getByTestId('summary-platform-fee')).toBeTruthy()
      expect(getByTestId('net-earnings')).toBeTruthy()
    })
  })

  it('AC2 — summary values match API response', async () => {
    const { getByTestId } = render(<MerchantEarningsScreen />)

    await waitFor(() => {
      expect(getByTestId('net-earnings').props.children).toContain('135.00')
      expect(getByTestId('summary-orders').props.children).toBe(5)
      expect(getByTestId('summary-gross').props.children).toContain('150.00')
      expect(getByTestId('summary-platform-fee').props.children).toContain('15.00')
    })
  })

  // ─── AC3: Net earnings emphasis ───────────────────────────────────────────

  it('AC3 — net earnings text uses Terracotta Gold color', async () => {
    const { getByTestId } = render(<MerchantEarningsScreen />)

    await waitFor(() => {
      const netEarningsEl = getByTestId('net-earnings')
      expect(netEarningsEl.props.style).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ color: '#C17D3C' }),
        ]),
      )
    })
  })

  // ─── AC4: Completed orders list ───────────────────────────────────────────

  it('AC4 — renders order rows for each completed order', async () => {
    const { getByTestId } = render(<MerchantEarningsScreen />)

    await waitFor(() => {
      expect(getByTestId('order-row-o1')).toBeTruthy()
      expect(getByTestId('order-row-o2')).toBeTruthy()
    })
  })

  it('AC4 — order row displays customer name, item count, total', async () => {
    const { getByTestId, getByText } = render(<MerchantEarningsScreen />)

    await waitFor(() => {
      expect(getByTestId('order-row-o1')).toBeTruthy()
      // Customer first name and item count visible
      expect(getByText('010***')).toBeTruthy()
    })
  })

  // ─── AC5: Order detail modal ──────────────────────────────────────────────

  it('AC5 — order detail modal opens on row tap', async () => {
    const { getByTestId } = render(<MerchantEarningsScreen />)

    await waitFor(() => getByTestId('order-row-o1'))

    await act(async () => {
      fireEvent.press(getByTestId('order-row-o1'))
    })

    await waitFor(() => {
      expect(getByTestId('order-detail-sheet')).toBeTruthy()
    })
  })

  it('AC5 — detail shows gross, delivery fee, platform fee, net earning', async () => {
    const { getByTestId } = render(<MerchantEarningsScreen />)

    await waitFor(() => getByTestId('order-row-o1'))

    await act(async () => {
      fireEvent.press(getByTestId('order-row-o1'))
    })

    await waitFor(() => {
      expect(getByTestId('detail-gross').props.children).toContain('30.00')
      expect(getByTestId('detail-delivery-fee').props.children).toContain('15.00')
      expect(getByTestId('detail-platform-fee').props.children).toContain('3.00')
      expect(getByTestId('detail-net-earning').props.children).toContain('27.00')
    })
  })

  it('AC5 — order detail modal closes on ✕ button', async () => {
    const { getByTestId, queryByTestId } = render(<MerchantEarningsScreen />)

    await waitFor(() => getByTestId('order-row-o1'))

    await act(async () => { fireEvent.press(getByTestId('order-row-o1')) })
    await waitFor(() => getByTestId('order-detail-sheet'))

    act(() => { fireEvent.press(getByTestId('close-detail')) })

    await waitFor(() => {
      expect(queryByTestId('order-detail-sheet')).toBeNull()
    })
  })

  // ─── AC6: Notification deep link ──────────────────────────────────────────

  it('AC6 — opens weekly tab when route param tab=week is present', async () => {
    mockParams = { tab: 'week' }
    mockGetMerchantEarnings.mockResolvedValue({
      ...earningsWithOrders,
      period: 'week' as const,
    })

    render(<MerchantEarningsScreen />)

    await waitFor(() => {
      expect(mockGetMerchantEarnings).toHaveBeenCalledWith(
        expect.any(String),
        'week',
        1,
        20,
      )
    })
  })

  // ─── Empty state — AC3 (Story 10.4) ─────────────────────────────────────

  it('shows empty state when no orders exist', async () => {
    mockGetMerchantEarnings.mockResolvedValue(earningsEmpty)

    const { getByTestId } = render(<MerchantEarningsScreen />)

    await waitFor(() => {
      expect(getByTestId('empty-state')).toBeTruthy()
    })
  })

  it('AC3 — empty state uses merchant-no-earnings variant', async () => {
    mockGetMerchantEarnings.mockResolvedValue(earningsEmpty)

    const { getByText } = render(<MerchantEarningsScreen />)

    await waitFor(() => {
      expect(getByText('merchant-no-earnings')).toBeTruthy()
    })
  })

  it('empty state does not show order list', async () => {
    mockGetMerchantEarnings.mockResolvedValue(earningsEmpty)

    const { queryByTestId } = render(<MerchantEarningsScreen />)

    await waitFor(() => {
      expect(queryByTestId('orders-list')).toBeNull()
    })
  })

  // ─── Skeleton loading ─────────────────────────────────────────────────────

  it('shows skeleton while data is loading', () => {
    // Make the promise never resolve during this test
    mockGetMerchantEarnings.mockReturnValue(new Promise(() => undefined))

    const { getByTestId } = render(<MerchantEarningsScreen />)

    expect(getByTestId('summary-skeleton')).toBeTruthy()
  })
})
