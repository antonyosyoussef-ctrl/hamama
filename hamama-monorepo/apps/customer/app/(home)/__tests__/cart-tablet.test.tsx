/**
 * Cart Screen — tablet layout tests (Story 10.3 AC2, AC6)
 *
 * AC2: On tablet (width ≥ 600dp), cart shows persistent side panel layout.
 * AC6: On phone (width < 600dp), cart shows standard vertical layout.
 */
import React from 'react'
import { render } from '@testing-library/react-native'
import CartScreen from '../cart'
import { useCartStore, type CartItem } from '../../../stores/cart.store'

// ─── Module mocks ─────────────────────────────────────────────────────────────

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
}))

jest.mock('../../../../hooks/useCartValidation', () => ({
  useCartValidation: () => ({
    validateAsync: jest.fn(),
    isValidating: false,
    error: null,
    reset: jest.fn(),
  }),
}))

jest.mock('../../../../components/MultiShopCartSummary', () => ({
  MultiShopCartSummary: () => {
    const { Text } = require('react-native')
    return <Text>MultiShopCartSummary</Text>
  },
}))

jest.mock('../../../../components/EmptyStateScreen', () => ({
  EmptyStateScreen: () => {
    const { Text } = require('react-native')
    return <Text>EmptyStateScreen</Text>
  },
}))

// Control useTablet return value per test
let mockIsTablet = false

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#FDF6ED',
    surface: '#FFF3E0',
    text: '#2C1810',
    textSecondary: '#6B4C35',
    primary: '#C17D3C',
    error: '#C0392B',
    border: '#E8D5B7',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  unavailableItemsAnnouncement: (count: number) => `${count} منتج غير متاح`,
  useTablet: () => mockIsTablet,
}))

// ─── Helpers ──────────────────────────────────────────────────────────────────

const SAMPLE_ITEM: CartItem = {
  id: 'i1',
  productId: 'p1',
  merchantId: 'm1',
  quantity: 2,
  unitPrice: 15,
  productName: 'حليب طازج',
  merchantName: 'سوبر ماركت النور',
}

function seedCart() {
  useCartStore.getState().addItem(SAMPLE_ITEM)
}

beforeEach(() => {
  jest.clearAllMocks()
  mockIsTablet = false
  useCartStore.setState({
    items: [],
    totalItems: 0,
    merchantCount: 0,
    subtotalByMerchant: {},
    itemsTotal: 0,
    deliveryFee: 0,
    grandTotal: 0,
  })
})

// ─── Tablet layout (AC2) ─────────────────────────────────────────────────────

describe('CartScreen — tablet layout (AC2)', () => {
  beforeEach(() => {
    mockIsTablet = true
    seedCart()
  })

  it('renders cart items (MultiShopCartSummary) on tablet', () => {
    const { getByText } = render(<CartScreen />)
    expect(getByText('MultiShopCartSummary')).toBeTruthy()
  })

  it('renders "ملخص الطلب" side panel title on tablet', () => {
    const { getByText } = render(<CartScreen />)
    expect(getByText('ملخص الطلب')).toBeTruthy()
  })

  it('renders checkout button in side panel on tablet', () => {
    const { getByText } = render(<CartScreen />)
    expect(getByText('إتمام الطلب')).toBeTruthy()
  })

  it('renders delivery fee in side panel on tablet', () => {
    const { getAllByText } = render(<CartScreen />)
    // Delivery fee appears in side panel
    const deliveryLabel = getAllByText('التوصيل:')
    expect(deliveryLabel.length).toBeGreaterThanOrEqual(1)
  })
})

// ─── Phone layout regression (AC6) ───────────────────────────────────────────

describe('CartScreen — phone layout regression (AC6)', () => {
  it('renders cart items on phone', () => {
    seedCart()
    const { getByText } = render(<CartScreen />)
    expect(getByText('MultiShopCartSummary')).toBeTruthy()
  })

  it('does NOT render tablet side panel title on phone', () => {
    seedCart()
    const { queryByText } = render(<CartScreen />)
    expect(queryByText('ملخص الطلب')).toBeNull()
  })

  it('renders sticky bottom bar with grand total on phone', () => {
    seedCart()
    const { getByText } = render(<CartScreen />)
    expect(getByText('الإجمالي:')).toBeTruthy()
    expect(getByText('إتمام الطلب')).toBeTruthy()
  })

  it('empty state renders on phone without side panel', () => {
    const { getByText, queryByText } = render(<CartScreen />)
    expect(getByText('السلة فاضية — ابدأ التسوق!')).toBeTruthy()
    expect(queryByText('ملخص الطلب')).toBeNull()
  })
})
