/**
 * Customer app tests — Story 12.7: Dark-Store Pilot Fulfillment
 *
 * Covers:
 *  - ShopProductCard: shows "من حمامة" badge when fulfillmentSource === 'hamama_dark_store'
 *  - ShopProductCard: shows darkStoreNameAr instead of merchantName for dark-store items
 *  - ShopProductCard: shows ETA chip when etaMinutes is present
 *  - ShopProductCard: no dark-store badge for normal merchant products
 *  - ShopProductCard: no ETA chip for normal merchant products
 */

import React from 'react'
import { render } from '@testing-library/react-native'
import { ShopProductCard } from '../components/ShopProductCard'
import type { ProductSummary } from '@hamama/shared-types'

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#fff',
    surface: '#f5f5f5',
    primary: '#2563EB',
    text: '#111',
    textSecondary: '#666',
    border: '#ddd',
    success: '#16a34a',
    warning: '#d97706',
    error: '#dc2626',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
  SkeletonPlaceholder: () => null,
  productItemLabel: (name: string) => name,
  addToCartLabel: (name: string) => `أضف ${name}`,
}))

const baseMerchantProduct: ProductSummary = {
  id: 'p1',
  name: 'طماطم',
  category: 'خضروات',
  price: 5.5,
  merchantId: 'm1',
  merchantName: 'سوبرماركت النيل',
  merchantPhotoUrl: null,
  isAvailable: true,
  neighborhoodId: 'n1',
}

const darkStoreProduct: ProductSummary = {
  ...baseMerchantProduct,
  id: 'p2',
  merchantId: 'dark-store-synth-ds1',
  fulfillmentSource: 'hamama_dark_store',
  darkStoreId: 'ds1',
  darkStoreNameAr: 'مستودع حمامة - المعادي',
  etaMinutes: 20,
}

describe('ShopProductCard — Story 12.7 dark-store fulfillment', () => {
  it('shows "من حمامة" badge for dark-store products', () => {
    const { getByAccessibilityLabel } = render(
      <ShopProductCard product={darkStoreProduct} />,
    )
    expect(getByAccessibilityLabel('من حمامة')).toBeTruthy()
  })

  it('displays darkStoreNameAr instead of merchantName for dark-store products', () => {
    const { getByText, queryByText } = render(
      <ShopProductCard product={darkStoreProduct} />,
    )
    expect(getByText('مستودع حمامة - المعادي')).toBeTruthy()
    expect(queryByText('سوبرماركت النيل')).toBeNull()
  })

  it('shows ETA chip when etaMinutes is present on dark-store product', () => {
    const { getByAccessibilityLabel } = render(
      <ShopProductCard product={darkStoreProduct} />,
    )
    expect(getByAccessibilityLabel('جاهز خلال 20 دقيقة')).toBeTruthy()
  })

  it('does NOT show dark-store badge for normal merchant product', () => {
    const { queryByAccessibilityLabel } = render(
      <ShopProductCard product={baseMerchantProduct} />,
    )
    expect(queryByAccessibilityLabel('من حمامة')).toBeNull()
  })

  it('does NOT show ETA chip for normal merchant product', () => {
    const { queryByText } = render(
      <ShopProductCard product={baseMerchantProduct} />,
    )
    // ETA chip text starts with ⚡ — verify it's absent
    expect(queryByText(/جاهز خلال/)).toBeNull()
  })
})
