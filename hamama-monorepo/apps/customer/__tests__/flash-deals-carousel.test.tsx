/**
 * Customer app tests — Story 11.5: Flash Deals Carousel
 *
 * Covers:
 *  - FlashDealsCarousel: renders when deals are present
 *  - FlashDealsCarousel: renders nothing when deals array is empty
 *  - FlashDealsCarousel: each deal card shows discount badge
 *  - FlashDealsCarousel: each deal card shows deal price and original price
 *  - FlashDealsCarousel: countdown shown for each deal
 *  - FlashDealsCarousel: optional note displayed when present
 */

import React from 'react'
import { render } from '@testing-library/react-native'
import { FlashDealsCarousel } from '../components/FlashDealsCarousel'
import type { FlashDealApiItem } from '@hamama/api-client'

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#fff',
    surface: '#f5f5f5',
    primary: '#2563EB',
    text: '#111',
    textSecondary: '#666',
    border: '#ddd',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
}))

// Use fake timers to prevent setInterval in countdown from firing during tests
beforeEach(() => {
  jest.useFakeTimers()
})

afterEach(() => {
  jest.clearAllTimers()
  jest.useRealTimers()
})

const future = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString()
const past = new Date(Date.now() - 1000).toISOString()

const baseDeal: FlashDealApiItem = {
  id: 'deal-1',
  merchantId: 'merchant-1',
  merchantName: 'محل تجربة',
  productId: 'product-1',
  productName: 'فول مدمس',
  discountPercent: 20,
  originalPrice: 20,
  dealPrice: 16,
  note: null,
  status: 'active',
  startsAt: new Date().toISOString(),
  expiresAt: future,
  createdAt: new Date().toISOString(),
}

describe('FlashDealsCarousel', () => {
  it('renders nothing when deals array is empty', () => {
    const { toJSON } = render(<FlashDealsCarousel deals={[]} />)
    expect(toJSON()).toBeNull()
  })

  it('renders the section title when deals are present', () => {
    const { getByText } = render(<FlashDealsCarousel deals={[baseDeal]} />)
    expect(getByText('عروض فلاش 🔥')).toBeTruthy()
  })

  it('shows a deal card for each deal', () => {
    const deals = [
      baseDeal,
      { ...baseDeal, id: 'deal-2', productName: 'عيش بلدي' },
    ]
    const { getByTestId } = render(<FlashDealsCarousel deals={deals} />)
    expect(getByTestId('flash-deal-card-deal-1')).toBeTruthy()
    expect(getByTestId('flash-deal-card-deal-2')).toBeTruthy()
  })

  it('shows discount badge with correct percent', () => {
    const { getByText } = render(<FlashDealsCarousel deals={[baseDeal]} />)
    expect(getByText('🔥 -20%')).toBeTruthy()
  })

  it('shows deal price and product name', () => {
    const { getByText } = render(<FlashDealsCarousel deals={[baseDeal]} />)
    expect(getByText('16.00 ج.م')).toBeTruthy()
    expect(getByText('فول مدمس')).toBeTruthy()
  })

  it('shows countdown timer element', () => {
    const { getByTestId } = render(<FlashDealsCarousel deals={[baseDeal]} />)
    expect(getByTestId('countdown-deal-1')).toBeTruthy()
  })

  it('shows "انتهى" for expired deal', () => {
    const expiredDeal: FlashDealApiItem = { ...baseDeal, expiresAt: past }
    const { getByText } = render(<FlashDealsCarousel deals={[expiredDeal]} />)
    expect(getByText('انتهى')).toBeTruthy()
  })

  it('shows note when deal has a note', () => {
    const dealWithNote: FlashDealApiItem = { ...baseDeal, note: 'كمية محدودة!' }
    const { getByText } = render(<FlashDealsCarousel deals={[dealWithNote]} />)
    expect(getByText('كمية محدودة!')).toBeTruthy()
  })
})
