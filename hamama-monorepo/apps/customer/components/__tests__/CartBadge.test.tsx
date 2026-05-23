/**
 * CartBadge unit tests — Story 3.3 AC9
 */
import React from 'react'
import { render } from '@testing-library/react-native'
import { CartBadge } from '../CartBadge'
import { useCartStore } from '../../stores/cart.store'

// Mock expo-router
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
}))

describe('CartBadge', () => {
  beforeEach(() => {
    useCartStore.setState({ items: [], totalItems: 0, merchantCount: 0 })
  })

  it('is hidden when cart is empty', () => {
    const { toJSON } = render(<CartBadge />)
    expect(toJSON()).toBeNull()
  })

  it('shows item count and merchant count when cart has items', () => {
    useCartStore.setState({
      items: [
        {
          id: '1',
          productId: 'p1',
          merchantId: 'm1',
          quantity: 3,
          unitPrice: 10,
          productName: 'Test',
          merchantName: 'Shop',
        },
        {
          id: '2',
          productId: 'p2',
          merchantId: 'm2',
          quantity: 4,
          unitPrice: 20,
          productName: 'Test2',
          merchantName: 'Shop2',
        },
      ],
      totalItems: 7,
      merchantCount: 2,
    })

    const { getByText } = render(<CartBadge />)
    expect(getByText('🛒 7 | 2 محلات')).toBeTruthy()
  })
})
