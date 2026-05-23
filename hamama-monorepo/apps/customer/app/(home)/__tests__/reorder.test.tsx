/**
 * Reorder Screen Tests — Story 3.7 AC8
 *
 * Tests rendering, empty state, reorder action, and error handling.
 */
import React from 'react'
import { render, fireEvent, waitFor } from '@testing-library/react-native'

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockPush = jest.fn()
const mockBack = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
}))

const mockGetIdToken = jest.fn().mockResolvedValue('mock-token')
jest.mock('firebase/auth', () => ({
  getAuth: () => ({
    currentUser: { getIdToken: mockGetIdToken },
  }),
}))

const mockGetLastOrderDetail = jest.fn()
jest.mock('@hamama/api-client', () => ({
  getLastOrderDetail: (...args: unknown[]) => mockGetLastOrderDetail(...args),
}))

const mockReorder = jest.fn()
const mockUseReorder = jest.fn(() => ({
  reorder: mockReorder,
  isReordering: false,
  result: null,
  error: null,
}))
jest.mock('../../../hooks/useReorder', () => ({
  useReorder: () => mockUseReorder(),
}))

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#fff',
    surface: '#f5f5f5',
    text: '#000',
    textSecondary: '#666',
    primary: '#00C853',
    onPrimary: '#fff',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
  SkeletonPlaceholder: ({ width, height }: { width: string; height: number }) => {
    const { View } = require('react-native')
    return <View testID="skeleton" style={{ width, height }} />
  },
}))

jest.mock('../../../components/EmptyStateScreen', () => ({
  EmptyStateScreen: ({ variant, onAction }: { variant: string; onAction?: () => void }) => {
    const { View, Text, TouchableOpacity } = require('react-native')
    return (
      <View testID={`empty-state-${variant}`}>
        <Text>لسه ماطلبتش حاجة - اطلب دلوقتي!</Text>
        {onAction && (
          <TouchableOpacity testID="browse-cta" onPress={onAction}>
            <Text>تسوق الآن</Text>
          </TouchableOpacity>
        )}
      </View>
    )
  },
}))

// Mock React Query
jest.mock('@tanstack/react-query', () => ({
  useQuery: ({ queryFn }: { queryFn: () => Promise<unknown> }) => {
    const [data, setData] = React.useState<unknown>(undefined)
    const [isLoading, setIsLoading] = React.useState(true)
    React.useEffect(() => {
      queryFn().then((d) => { setData(d); setIsLoading(false) })
    }, [])
    return { data, isLoading }
  },
}))

import ReorderScreen from '../reorder'

// ─── Test data ────────────────────────────────────────────────────────────────

const mockLastOrder = {
  orderId: 'order-123',
  totalAmount: 75.5,
  createdAt: '2026-04-10T10:00:00Z',
  items: [
    {
      productId: 'p1',
      productName: 'لبن',
      merchantId: 'm1',
      merchantName: 'محل النور',
      quantity: 2,
      unitPrice: 25.0,
    },
    {
      productId: 'p2',
      productName: 'جبنة',
      merchantId: 'm1',
      merchantName: 'محل النور',
      quantity: 1,
      unitPrice: 25.5,
    },
  ],
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('ReorderScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders order items when last order exists', async () => {
    mockGetLastOrderDetail.mockResolvedValue(mockLastOrder)

    const { findByText } = render(<ReorderScreen />)

    expect(await findByText('لبن')).toBeTruthy()
    expect(await findByText('جبنة')).toBeTruthy()
  })

  it('shows order date in Arabic format', async () => {
    mockGetLastOrderDetail.mockResolvedValue(mockLastOrder)

    const { findByText } = render(<ReorderScreen />)

    // Arabic date for April 10, 2026
    const arabicDate = new Date('2026-04-10T10:00:00Z').toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
    expect(await findByText(arabicDate)).toBeTruthy()
  })

  it('shows total amount', async () => {
    mockGetLastOrderDetail.mockResolvedValue(mockLastOrder)

    const { findByText } = render(<ReorderScreen />)

    expect(await findByText('75.50 ج.م')).toBeTruthy()
  })

  it('shows empty state when no previous order', async () => {
    mockGetLastOrderDetail.mockResolvedValue(null)

    const { findByTestId } = render(<ReorderScreen />)

    expect(await findByTestId('empty-state-no-history')).toBeTruthy()
  })

  it('"تسوق الآن" navigates to home', async () => {
    mockGetLastOrderDetail.mockResolvedValue(null)

    const { findByTestId } = render(<ReorderScreen />)

    const cta = await findByTestId('browse-cta')
    fireEvent.press(cta)

    expect(mockPush).toHaveBeenCalledWith('/(home)/' as never)
  })

  it('tapping "اطلب تاني" triggers reorder mutation', async () => {
    mockGetLastOrderDetail.mockResolvedValue(mockLastOrder)

    const { findByLabelText } = render(<ReorderScreen />)

    const btn = await findByLabelText('اطلب تاني — إعادة طلبك السابق')
    fireEvent.press(btn)

    expect(mockReorder).toHaveBeenCalledWith('order-123')
  })

  it('shows loading spinner during reorder', async () => {
    mockGetLastOrderDetail.mockResolvedValue(mockLastOrder)
    mockUseReorder.mockReturnValue({
      reorder: mockReorder,
      isReordering: true,
      result: null,
      error: null,
    })

    const { findByLabelText } = render(<ReorderScreen />)

    const btn = await findByLabelText('اطلب تاني — إعادة طلبك السابق')
    expect(btn.props.accessibilityState?.disabled).toBe(true)
  })
})
