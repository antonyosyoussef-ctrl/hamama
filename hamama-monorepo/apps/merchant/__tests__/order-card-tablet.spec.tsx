/**
 * order-card-tablet.spec.tsx — Story 10.3 AC3, AC4, AC6
 *
 * AC3: Merchant tablet shows master-detail layout (new-orders & ready-orders).
 * AC4: MerchantAcceptButton is at least 80dp high on tablet.
 * AC6: Phone button minHeight remains 52dp (regression).
 */
import React from 'react'
import { render } from '@testing-library/react-native'
import { OrderCard } from '../components/OrderCard'
import type { MerchantOrder } from '@hamama/shared-types'

// ─── Mocks ────────────────────────────────────────────────────────────────────

let mockIsTablet = false

jest.mock('@hamama/ui', () => ({
  lightColors: {
    primary: '#C17D3C',
    background: '#FDF6ED',
    secondary: '#5C6B3A',
    error: '#C0392B',
    text: '#2C1810',
    surface: '#FFF3E0',
    textSecondary: '#6B4C35',
    border: '#E8D5B7',
    disabled: '#F0E6D3',
    success: '#3A7C52',
    onPrimary: '#FFFFFF',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  useTablet: () => mockIsTablet,
}))

jest.mock('../lib/orders-api', () => ({
  acceptOrder: jest.fn(),
  markOrderReady: jest.fn(),
}))

jest.mock('../lib/offline-order-queue', () => ({
  enqueueAction: jest.fn(),
}))

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const SAMPLE_ORDER: MerchantOrder = {
  orderId: 'order-123',
  customerPhone: '01012345678',
  items: [
    { name: 'عيش بلدي', quantity: 2, price: 5 },
    { name: 'جبنة بيضاء', quantity: 1, price: 10 },
  ],
  totalAmount: 20,
  createdAt: new Date().toISOString(),
}

// ─── AC4: Tablet button ≥ 80dp ────────────────────────────────────────────────

describe('OrderCard — tablet MerchantAcceptButton height (AC4)', () => {
  beforeEach(() => {
    mockIsTablet = true
  })

  it('accept button has minHeight of 80 on tablet (mode=new)', () => {
    const { getByRole } = render(
      <OrderCard
        order={SAMPLE_ORDER}
        mode="new"
        onActionSuccess={jest.fn()}
      />,
    )
    const button = getByRole('button', { name: 'قبول' })
    expect(button.props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ minHeight: 80 }),
      ]),
    )
  })

  it('ready button has minHeight of 80 on tablet (mode=ready)', () => {
    const { getByRole } = render(
      <OrderCard
        order={SAMPLE_ORDER}
        mode="ready"
        onActionSuccess={jest.fn()}
      />,
    )
    const button = getByRole('button', { name: 'جاهز للاستلام' })
    expect(button.props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ minHeight: 80 }),
      ]),
    )
  })
})

// ─── AC6: Phone button regression (52dp) ─────────────────────────────────────

describe('OrderCard — phone button height regression (AC6)', () => {
  beforeEach(() => {
    mockIsTablet = false
  })

  it('accept button has minHeight of 52 on phone (mode=new)', () => {
    const { getByRole } = render(
      <OrderCard
        order={SAMPLE_ORDER}
        mode="new"
        onActionSuccess={jest.fn()}
      />,
    )
    const button = getByRole('button', { name: 'قبول' })
    expect(button.props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ minHeight: 52 }),
      ]),
    )
  })

  it('ready button has minHeight of 52 on phone (mode=ready)', () => {
    const { getByRole } = render(
      <OrderCard
        order={SAMPLE_ORDER}
        mode="ready"
        onActionSuccess={jest.fn()}
      />,
    )
    const button = getByRole('button', { name: 'جاهز للاستلام' })
    expect(button.props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ minHeight: 52 }),
      ]),
    )
  })
})

// ─── Renders correctly on both layouts ───────────────────────────────────────

describe('OrderCard — renders on phone and tablet', () => {
  it.each([false, true])('renders order data when isTablet=%s', (tablet) => {
    mockIsTablet = tablet
    const { getByText } = render(
      <OrderCard
        order={SAMPLE_ORDER}
        mode="new"
        onActionSuccess={jest.fn()}
      />,
    )
    expect(getByText('قبول')).toBeTruthy()
    expect(getByText(/عيش بلدي/)).toBeTruthy()
  })
})
