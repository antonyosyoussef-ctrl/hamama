/**
 * ShopProductCard unit tests — Story 3.3 AC5, Story 7.6 AC1/AC3/AC4
 */
import React from 'react'
import { render } from '@testing-library/react-native'
import { ShopProductCard } from '../ShopProductCard'
import type { ProductSummary } from '@hamama/shared-types'

const mockProduct: ProductSummary = {
  id: 'prod-1',
  name: 'حليب طازج',
  category: 'dairy',
  price: 25.5,
  merchantId: 'merch-1',
  merchantName: 'سوبر ماركت النور',
  isAvailable: true,
  neighborhoodId: 'nb-1',
}

describe('ShopProductCard', () => {
  it('renders product name, price and merchant name', () => {
    const { getByText } = render(<ShopProductCard product={mockProduct} />)

    expect(getByText('حليب طازج')).toBeTruthy()
    expect(getByText('25.50 ج.م')).toBeTruthy()
    expect(getByText('سوبر ماركت النور')).toBeTruthy()
  })

  it('shows skeleton when loading=true', () => {
    const { queryByText } = render(<ShopProductCard loading />)

    // Should not render product text when loading
    expect(queryByText('حليب طازج')).toBeNull()
  })

  // Story 7.6 — Rating display
  it('shows numeric star rating when averageRating is not null (≥5 reviews)', () => {
    const product: ProductSummary = {
      ...mockProduct,
      ratingSummary: { averageRating: 4.3, reviewCount: 12, displayLabel: null },
    }
    const { getByText } = render(<ShopProductCard product={product} />)

    expect(getByText('★ 4.3  (12)')).toBeTruthy()
  })

  it('shows تقييم جديد label when review count is below threshold', () => {
    const product: ProductSummary = {
      ...mockProduct,
      ratingSummary: { averageRating: null, reviewCount: 3, displayLabel: 'تقييم جديد' },
    }
    const { getByText } = render(<ShopProductCard product={product} />)

    expect(getByText('تقييم جديد')).toBeTruthy()
  })

  it('renders without rating when ratingSummary is absent (backward compat)', () => {
    const { queryByText } = render(<ShopProductCard product={mockProduct} />)

    expect(queryByText(/★/)).toBeNull()
    expect(queryByText('تقييم جديد')).toBeNull()
  })

  // Story 12.7 — Dark-store badge and ETA chip
  it('shows من حمامة badge when fulfillmentSource is hamama_dark_store', () => {
    const product: ProductSummary = {
      ...mockProduct,
      fulfillmentSource: 'hamama_dark_store',
      darkStoreId: 'ds-1',
      etaMinutes: 30,
      darkStoreNameAr: 'محل حمامة — المعادي',
    }
    const { getByText } = render(<ShopProductCard product={product} />)

    expect(getByText('🕊️ من حمامة')).toBeTruthy()
    expect(getByText('⚡ جاهز خلال 30 دقيقة')).toBeTruthy()
  })

  it('shows darkStoreNameAr instead of merchantName for dark-store products', () => {
    const product: ProductSummary = {
      ...mockProduct,
      fulfillmentSource: 'hamama_dark_store',
      darkStoreNameAr: 'محل حمامة — المعادي',
    }
    const { getByText, queryByText } = render(<ShopProductCard product={product} />)

    expect(getByText('محل حمامة — المعادي')).toBeTruthy()
    expect(queryByText('سوبر ماركت النور')).toBeNull()
  })

  it('does NOT show من حمامة badge for regular merchant products', () => {
    const { queryByText } = render(<ShopProductCard product={mockProduct} />)

    expect(queryByText('🕊️ من حمامة')).toBeNull()
    expect(queryByText(/جاهز خلال/)).toBeNull()
  })
})
