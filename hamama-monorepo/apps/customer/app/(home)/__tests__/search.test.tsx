/**
 * Search Screen tests — Story 3.4 AC1–AC7
 */
import React from 'react'
import { render, fireEvent, waitFor } from '@testing-library/react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'

// ─── Mocks ────────────────────────────────────────────────────────────────────

// Mock firebase/auth
jest.mock('firebase/auth', () => ({
  getAuth: () => ({
    currentUser: { getIdToken: jest.fn().mockResolvedValue('mock-token') },
  }),
}))

// Mock @hamama/api-client
const mockSearchProducts = jest.fn()
jest.mock('@hamama/api-client', () => ({
  searchProducts: (...args: unknown[]) => mockSearchProducts(...args),
}))

// Mock @react-native-community/netinfo
let mockIsConnected = true
jest.mock('@react-native-community/netinfo', () => ({
  useNetInfo: () => ({ isConnected: mockIsConnected }),
}))

// Mock debounce to keep screen tests focused on screen behavior.
jest.mock('../../../hooks/useDebounce', () => ({
  useDebounce: (value: string) => value,
}))

// Mock @react-native-async-storage/async-storage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
  removeItem: jest.fn().mockResolvedValue(undefined),
}))

// Mock stores
const mockAddItem = jest.fn(() => true)
jest.mock('../../../../stores/cart.store', () => ({
  useCartStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      items: [],
      totalItems: 0,
      merchantCount: 0,
      addItem: mockAddItem,
      removeItem: jest.fn(),
      clear: jest.fn(),
    }),
}))

jest.mock('../../../../stores/location.store', () => ({
  useLocationStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      neighborhoodId: 'nb-test-1',
      neighborhoodName: 'المعادي',
    }),
}))

// Mock @hamama/ui
jest.mock('@hamama/ui', () => {
  const { View, Text, TouchableOpacity } = require('react-native')
  return {
    lightColors: {
      background: '#fff',
      surface: '#f5f5f5',
      text: '#000',
      textSecondary: '#666',
      primary: '#4CAF50',
      onPrimary: '#fff',
      error: '#f44336',
    },
    spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
    useTablet: () => false,
    SkeletonPlaceholder: ({ width, height }: { width: string | number; height: number }) => (
      <View testID="skeleton-placeholder" style={{ width, height }} />
    ),
    EmptyStateScreen: ({
      variant,
      query,
      onAction,
      testID,
    }: {
      variant: string
      query?: string
      onAction?: () => void
      testID?: string
    }) => {
      const message =
        variant === 'no-results'
          ? query
            ? `مفيش نتايج لـ '${query}'`
            : 'مفيش نتايج — جرب كلمة تانية'
          : variant === 'offline'
          ? 'مفيش إنترنت - تحقق من الاتصال'
          : variant
      return (
        <View testID={testID ?? 'empty-state-screen'} accessibilityRole="alert">
          <Text>{message}</Text>
          {onAction && <TouchableOpacity onPress={onAction} testID="empty-state-cta" />}
        </View>
      )
    },
  }
})

// Mock TanStack Query
let mockQueryResult = {
  data: undefined as { products: Array<Record<string, unknown>>; total: number; query: string } | undefined,
  isLoading: false,
  isError: false,
  error: null,
  refetch: jest.fn(),
}
const mockUseQuery = jest.fn((options: unknown) => mockQueryResult)
jest.mock('@tanstack/react-query', () => ({
  useQuery: (options: unknown) => mockUseQuery(options),
}))

// Mock expo-router
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
}))

import SearchScreen from '../search'

describe('SearchScreen', () => {
  beforeEach(() => {
    mockQueryResult = {
      data: undefined,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    }
    mockIsConnected = true
    mockSearchProducts.mockReset()
    mockAddItem.mockReset()
    mockAddItem.mockReturnValue(true)
    mockUseQuery.mockClear()
    ;(AsyncStorage.getItem as jest.Mock).mockResolvedValue(null)
  })

  it('renders search input with autofocus', () => {
    const { getByLabelText } = render(<SearchScreen />)
    const input = getByLabelText('بحث عن منتجات')
    expect(input).toBeTruthy()
    expect(input.props.autoFocus).toBe(true)
  })

  it('shows skeleton loading state while searching', () => {
    mockQueryResult = { data: undefined, isLoading: true, isError: false, error: null, refetch: jest.fn() }
    const { getAllByTestId, getByLabelText } = render(<SearchScreen />)

    // Type something to trigger search mode
    fireEvent.changeText(getByLabelText('بحث عن منتجات'), 'حليب')

    const skeletons = getAllByTestId('skeleton-placeholder')
    expect(skeletons.length).toBeGreaterThan(0)
  })

  it('renders product results in grid after typing a query', () => {
    mockQueryResult = {
      data: {
        products: [
          {
            id: 'p1',
            name: 'حليب طازج',
            category: 'dairy',
            price: 25.5,
            merchantId: 'm1',
            merchantName: 'سوبر ماركت',
            isAvailable: true,
            neighborhoodId: 'nb-1',
          },
        ],
        total: 1,
        query: 'حليب',
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    }

    const { getByText, getByLabelText } = render(<SearchScreen />)
    fireEvent.changeText(getByLabelText('بحث عن منتجات'), 'حليب')
    // Result count shown
    expect(getByText('1 نتيجة')).toBeTruthy()
  })

  it('shows EmptyStateScreen when no results', () => {
    mockQueryResult = {
      data: { products: [], total: 0, query: 'xyz' },
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    }

    const { getByLabelText, getByText } = render(<SearchScreen />)
    fireEvent.changeText(getByLabelText('بحث عن منتجات'), 'xyz')

    expect(getByText("مفيش نتايج لـ 'xyz'")).toBeTruthy()
  })

  it('clears query when ✕ button tapped', () => {
    const { getByLabelText, queryByLabelText } = render(<SearchScreen />)
    const input = getByLabelText('بحث عن منتجات')

    fireEvent.changeText(input, 'حليب')
    const clearBtn = getByLabelText('مسح البحث')
    fireEvent.press(clearBtn)

    expect(input.props.value).toBe('')
  })

  it('shows recent searches when query is empty', async () => {
    ;(AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(['حليب']))
    const { getByText } = render(<SearchScreen />)

    await waitFor(() => {
      expect(getByText('بحث سابق')).toBeTruthy()
      expect(getByText('حليب')).toBeTruthy()
    })
  })

  it('adds item to cart when add button is tapped', () => {
    mockQueryResult = {
      data: {
        products: [
          {
            id: 'p1',
            name: 'حليب طازج',
            category: 'dairy',
            price: 25.5,
            merchantId: 'm1',
            merchantName: 'سوبر ماركت',
            isAvailable: true,
            neighborhoodId: 'nb-1',
          },
        ],
        total: 1,
        query: 'حليب',
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    }

    const { getByText, getByLabelText } = render(<SearchScreen />)
    fireEvent.changeText(getByLabelText('بحث عن منتجات'), 'حليب')
    fireEvent.press(getByText('إضافة'))

    expect(mockAddItem).toHaveBeenCalledWith(
      expect.objectContaining({
        productId: 'p1',
        merchantId: 'm1',
        productName: 'حليب طازج',
        merchantName: 'سوبر ماركت',
      }),
    )
  })

  it('shows offline message and keeps recent searches visible without enabling search', async () => {
    mockIsConnected = false
    ;(AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(['عيش']))

    const { getByLabelText, getByText } = render(<SearchScreen />)
    fireEvent.changeText(getByLabelText('بحث عن منتجات'), 'لبن')

    expect(getByText('مفيش إنترنت — جرب لما الاتصال يرجع')).toBeTruthy()
    await waitFor(() => expect(getByText('عيش')).toBeTruthy())
    expect(mockUseQuery).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false }))
  })
})
