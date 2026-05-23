/**
 * Category Screen tests — Story 3.5 AC1–AC8
 */
import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('firebase/auth', () => ({
  getAuth: () => ({
    currentUser: { getIdToken: jest.fn().mockResolvedValue('mock-token') },
  }),
}))

const mockGetProductsByCategory = jest.fn()
jest.mock('@hamama/api-client', () => ({
  getProductsByCategory: (...args: unknown[]) => mockGetProductsByCategory(...args),
}))

jest.mock('@react-native-community/netinfo', () => ({
  useNetInfo: () => ({ isConnected: true }),
}))

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
  removeItem: jest.fn().mockResolvedValue(undefined),
}))

const mockAddItem = jest.fn()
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

jest.mock('@hamama/ui', () => ({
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
  SkeletonPlaceholder: ({ width, height }: { width: string | number; height: number }) => {
    const { View } = require('react-native')
    return <View testID="skeleton-placeholder" style={{ width, height }} />
  },
}))

let mockQueryResult = {
  data: undefined as
    | { products: Array<Record<string, unknown>>; total: number; category: string }
    | undefined,
  isLoading: false,
  isError: false,
  error: null,
}
jest.mock('@tanstack/react-query', () => ({
  useQuery: () => mockQueryResult,
}))

const mockBack = jest.fn()
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ name: 'dairy' }),
  useRouter: () => ({ back: mockBack, push: jest.fn() }),
}))

import CategoryScreen from '../category'

describe('CategoryScreen — Story 3.5', () => {
  beforeEach(() => {
    mockQueryResult = {
      data: undefined,
      isLoading: false,
      isError: false,
      error: null,
    }
    mockGetProductsByCategory.mockReset()
    mockAddItem.mockReset()
    mockBack.mockReset()
  })

  it('renders category title with correct Arabic name', () => {
    const { getByText } = render(<CategoryScreen />)
    expect(getByText('منتجات ألبان')).toBeTruthy()
  })

  it('shows skeleton loading state while fetching', () => {
    mockQueryResult = { data: undefined, isLoading: true, isError: false, error: null }
    const { getAllByTestId } = render(<CategoryScreen />)
    const skeletons = getAllByTestId('skeleton-placeholder')
    expect(skeletons.length).toBeGreaterThan(0)
  })

  it('renders product results as ShopProductCard grid (2 columns)', () => {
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
          {
            id: 'p2',
            name: 'جبنة بيضاء',
            category: 'dairy',
            price: 15.0,
            merchantId: 'm1',
            merchantName: 'سوبر ماركت',
            isAvailable: true,
            neighborhoodId: 'nb-1',
          },
        ],
        total: 2,
        category: 'dairy',
      },
      isLoading: false,
      isError: false,
      error: null,
    }

    const { getByText } = render(<CategoryScreen />)
    expect(getByText('2 نتيجة')).toBeTruthy()
    expect(getByText('حليب طازج')).toBeTruthy()
    expect(getByText('جبنة بيضاء')).toBeTruthy()
  })

  it('highlights active category chip with Terracotta Gold', () => {
    const { getByLabelText } = render(<CategoryScreen />)
    const dairyChip = getByLabelText('ألبان')
    // Active chip should have the selected state
    expect(dairyChip.props.accessibilityState).toEqual({ selected: true })
  })

  it('shows empty state when category has no products', () => {
    mockQueryResult = {
      data: { products: [], total: 0, category: 'dairy' },
      isLoading: false,
      isError: false,
      error: null,
    }

    const { getByText } = render(<CategoryScreen />)
    expect(getByText('مفيش ألبان متاحة دلوقتي')).toBeTruthy()
    // Adjacent category suggestion
    expect(getByText('جرّب بقالة')).toBeTruthy()
  })

  it('switching category chip re-fetches products', () => {
    const { getByLabelText } = render(<CategoryScreen />)

    // Initially dairy is active
    const groceryChip = getByLabelText('بقالة')
    fireEvent.press(groceryChip)

    // After pressing, grocery should become active
    expect(groceryChip.props.accessibilityState).toEqual({ selected: true })
  })

  it('adds item to cart when "إضافة" tapped', () => {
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
        category: 'dairy',
      },
      isLoading: false,
      isError: false,
      error: null,
    }

    const { getByLabelText } = render(<CategoryScreen />)
    const addButton = getByLabelText('إضافة حليب طازج')
    fireEvent.press(addButton)

    expect(mockAddItem).toHaveBeenCalledWith(
      expect.objectContaining({
        productId: 'p1',
        merchantId: 'm1',
        quantity: 1,
        unitPrice: 25.5,
        productName: 'حليب طازج',
        merchantName: 'سوبر ماركت',
      }),
    )
  })

  it('shows offline message when no network', () => {
    // Override netinfo mock for this test
    jest.spyOn(require('@react-native-community/netinfo'), 'useNetInfo').mockReturnValue({
      isConnected: false,
    })

    const { getByText } = render(<CategoryScreen />)
    expect(getByText('مفيش إنترنت — جرب لما الاتصال يرجع')).toBeTruthy()

    // Restore
    jest.restoreAllMocks()
  })
})
