/**
 * MultiShopCartSummary tests — Story 3.6 AC1–AC3/AC7/AC10
 */
import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'
import { MultiShopCartSummary } from '../MultiShopCartSummary'
import { useCartStore, type CartItem } from '../../stores/cart.store'

// Reset store before each test
beforeEach(() => {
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

function addItems(items: CartItem[]) {
  for (const item of items) {
    useCartStore.getState().addItem(item)
  }
}

const MERCHANT_A_ITEMS: CartItem[] = [
  {
    id: 'i1', productId: 'p1', merchantId: 'm1', quantity: 2,
    unitPrice: 15, productName: 'لبن كامل الدسم', merchantName: 'عم صابر — بقالة',
  },
  {
    id: 'i2', productId: 'p2', merchantId: 'm1', quantity: 1,
    unitPrice: 15, productName: 'جبنة بيضاء', merchantName: 'عم صابر — بقالة',
  },
]

const MERCHANT_B_ITEMS: CartItem[] = [
  {
    id: 'i3', productId: 'p3', merchantId: 'm2', quantity: 1,
    unitPrice: 25, productName: 'بانادول أطفال', merchantName: 'صيدلية النور',
  },
]

describe('MultiShopCartSummary', () => {
  it('renders merchant groups with headers', () => {
    addItems([...MERCHANT_A_ITEMS, ...MERCHANT_B_ITEMS])
    const { getByText } = render(<MultiShopCartSummary />)

    expect(getByText('عم صابر — بقالة')).toBeTruthy()
    expect(getByText('صيدلية النور')).toBeTruthy()
  })

  it('shows item name, quantity, and line total', () => {
    addItems(MERCHANT_A_ITEMS)
    const { getByText } = render(<MultiShopCartSummary />)

    expect(getByText('لبن كامل الدسم')).toBeTruthy()
    expect(getByText('2')).toBeTruthy() // quantity
    expect(getByText('30.00 ج.م')).toBeTruthy() // 2*15
  })

  it('shows merchant subtotals', () => {
    addItems([...MERCHANT_A_ITEMS, ...MERCHANT_B_ITEMS])
    const { getByText } = render(<MultiShopCartSummary />)

    // Merchant A: (2*15) + (1*15) = 45
    expect(getByText('المجموع: 45.00 ج.م')).toBeTruthy()
    // Merchant B: 1*25 = 25
    expect(getByText('المجموع: 25.00 ج.م')).toBeTruthy()
  })

  it('tapping "+" increments quantity', () => {
    addItems([MERCHANT_A_ITEMS[0]!])
    const { getAllByAccessibilityLabel, getByText } = render(<MultiShopCartSummary />)

    const plusButtons = getAllByAccessibilityLabel('زيادة الكمية')
    fireEvent.press(plusButtons[0]!)

    expect(getByText('3')).toBeTruthy() // was 2, now 3
  })

  it('tapping "−" decrements quantity', () => {
    addItems([MERCHANT_A_ITEMS[0]!])
    const { getAllByAccessibilityLabel, getByText } = render(<MultiShopCartSummary />)

    const minusButtons = getAllByAccessibilityLabel('تقليل الكمية')
    fireEvent.press(minusButtons[0]!)

    expect(getByText('1')).toBeTruthy() // was 2, now 1
  })

  it('tapping "−" on qty=1 removes item', () => {
    addItems([MERCHANT_B_ITEMS[0]!]) // qty=1
    const { getAllByAccessibilityLabel, queryByText } = render(<MultiShopCartSummary />)

    const minusButtons = getAllByAccessibilityLabel('تقليل الكمية')
    fireEvent.press(minusButtons[0]!)

    expect(queryByText('بانادول أطفال')).toBeNull()
  })

  it('tapping "حذف" removes item', () => {
    addItems([MERCHANT_B_ITEMS[0]!])
    const { getAllByText, queryByText } = render(<MultiShopCartSummary />)

    const deleteButtons = getAllByText('حذف')
    fireEvent.press(deleteButtons[0]!)

    expect(queryByText('بانادول أطفال')).toBeNull()
  })

  it('removing last item from merchant removes entire section', () => {
    addItems([...MERCHANT_A_ITEMS, ...MERCHANT_B_ITEMS])
    const { getAllByText, queryByText } = render(<MultiShopCartSummary />)

    // Remove the only item from merchant B
    // Find delete buttons — the last one belongs to merchant B item
    const deleteButtons = getAllByText('حذف')
    fireEvent.press(deleteButtons[deleteButtons.length - 1]!)

    expect(queryByText('صيدلية النور')).toBeNull()
    expect(queryByText('عم صابر — بقالة')).toBeTruthy()
  })

  it('highlights unavailable items with red warning', () => {
    addItems(MERCHANT_A_ITEMS)
    const { getByText } = render(
      <MultiShopCartSummary unavailableProductIds={['p1']} />,
    )

    expect(getByText('هذا المنتج مش متاح دلوقتي')).toBeTruthy()
  })

  it('renders correctly with single merchant', () => {
    addItems(MERCHANT_A_ITEMS)
    const { getByText, queryByText } = render(<MultiShopCartSummary />)

    expect(getByText('عم صابر — بقالة')).toBeTruthy()
    expect(queryByText('صيدلية النور')).toBeNull()
  })

  it('renders correctly with 3 merchants', () => {
    addItems([
      ...MERCHANT_A_ITEMS,
      ...MERCHANT_B_ITEMS,
      {
        id: 'i4', productId: 'p4', merchantId: 'm3', quantity: 1,
        unitPrice: 10, productName: 'طماطم', merchantName: 'خضار الحاج',
      },
    ])
    const { getByText } = render(<MultiShopCartSummary />)

    expect(getByText('عم صابر — بقالة')).toBeTruthy()
    expect(getByText('صيدلية النور')).toBeTruthy()
    expect(getByText('خضار الحاج')).toBeTruthy()
  })
})
