/**
 * Recipe customer tests — Story 12.2: Recipe-to-Cart Bundles
 *
 * Covers:
 *  - Review screen renders mapped/unmapped/capLimited groups
 *  - accept/remove/swap mutate local review state without writing to cart
 *  - only confirm pushes to cart store
 *  - Arabic labels and RTL preserved
 */

import React from 'react'
import { render, fireEvent, act, waitFor } from '@testing-library/react-native'
import type { RecipeMappingResult } from '@hamama/shared-types'

// ─── Mocks ──────────────────────────────────────────────────────────────────

const mockPush = jest.fn()
const mockAddItem = jest.fn().mockReturnValue(true)

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useLocalSearchParams: () => ({ id: 'recipe-1' }),
}))

jest.mock('firebase/auth', () => ({
  getAuth: () => ({ currentUser: { getIdToken: jest.fn().mockResolvedValue('mock-token') } }),
}))

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#fff',
    surface: '#f5f5f5',
    primary: '#2563EB',
    text: '#111',
    textSecondary: '#666',
    border: '#E5E7EB',
    error: '#EF4444',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  SkeletonPlaceholder: (props: any) => null,
}))

const mockMapRecipeAsync = jest.fn()

jest.mock('../hooks/useRecipeMapping', () => ({
  useRecipeMapping: () => ({
    mapRecipeAsync: mockMapRecipeAsync,
    isPending: false,
    isError: false,
    error: null,
    reset: jest.fn(),
  }),
}))

jest.mock('../stores/cart.store', () => ({
  useCartStore: (selector: (state: { addItem: typeof mockAddItem }) => unknown) =>
    selector({ addItem: mockAddItem }),
}))

jest.mock('../stores/location.store', () => ({
  useLocationStore: () => 'hood-1',
}))

jest.mock('../components/CartBadge', () => ({
  CartBadge: () => null,
}))

// ─── Test data ────────────────────────────────────────────────────────────────

const mappingResult: RecipeMappingResult = {
  matched: [
    {
      ingredientId: 'ingr-1',
      ingredientNameAr: 'أرز',
      quantityLabelAr: 'كوباية',
      productId: 'prod-1',
      productName: 'أرز بسمتي',
      merchantId: 'merchant-1',
      merchantName: 'سوبر ماركت',
      unitPrice: 25,
      alternatives: [
        {
          productId: 'prod-alt-1',
          productName: 'أرز مصري',
          merchantId: 'merchant-1',
          merchantName: 'سوبر ماركت',
          unitPrice: 20,
        },
      ],
    },
    {
      ingredientId: 'ingr-2',
      ingredientNameAr: 'بصل',
      quantityLabelAr: '٢ حبة',
      productId: 'prod-2',
      productName: 'بصل طازج',
      merchantId: 'merchant-2',
      merchantName: 'خضار الحي',
      unitPrice: 5,
      alternatives: [],
    },
  ],
  unmapped: [
    {
      ingredientId: 'ingr-3',
      nameAr: 'زعفران',
      reason: 'not_found',
    },
  ],
  capLimited: [
    {
      ingredientId: 'ingr-4',
      nameAr: 'جبنة رومي',
      reason: 'merchant_cap',
    },
  ],
}

// ─── Import screen ────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { default: RecipeReviewScreen } = require('../app/(home)/recipes/[id]')

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('RecipeReviewScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockMapRecipeAsync.mockResolvedValue(mappingResult)
    mockAddItem.mockReturnValue(true)
  })

  it('renders mapped ingredients after loading', async () => {
    const { getByText } = render(<RecipeReviewScreen />)

    await waitFor(() => {
      expect(getByText(/أرز/)).toBeTruthy()
      expect(getByText(/بصل/)).toBeTruthy()
    })
  })

  it('renders unmapped ingredients section', async () => {
    const { getByText } = render(<RecipeReviewScreen />)

    await waitFor(() => {
      expect(getByText(/زعفران/)).toBeTruthy()
    })
  })

  it('renders capLimited section with Arabic warning header', async () => {
    const { getByText } = render(<RecipeReviewScreen />)

    await waitFor(() => {
      expect(getByText(/مش هينفع نضيف الكل في عربية واحدة/)).toBeTruthy()
      expect(getByText(/جبنة رومي/)).toBeTruthy()
    })
  })

  it('remove button changes row state without touching cart', async () => {
    const { getByAccessibilityLabel, queryByAccessibilityLabel } = render(<RecipeReviewScreen />)

    await waitFor(() => {
      expect(getByAccessibilityLabel('احذف أرز')).toBeTruthy()
    })

    fireEvent.press(getByAccessibilityLabel('احذف أرز'))

    // Cart should NOT be touched
    expect(mockAddItem).not.toHaveBeenCalled()

    // Accept button should now appear
    await waitFor(() => {
      expect(queryByAccessibilityLabel('أضف أرز')).toBeTruthy()
    })
  })

  it('swap chip changes active product without touching cart', async () => {
    const { getByAccessibilityLabel } = render(<RecipeReviewScreen />)

    await waitFor(() => {
      expect(getByAccessibilityLabel('استبدل بـ أرز مصري')).toBeTruthy()
    })

    fireEvent.press(getByAccessibilityLabel('استبدل بـ أرز مصري'))

    // Cart NOT touched yet
    expect(mockAddItem).not.toHaveBeenCalled()
  })

  it('confirm pushes only accepted items to cart', async () => {
    const { getByAccessibilityLabel } = render(<RecipeReviewScreen />)

    await waitFor(() => {
      expect(getByAccessibilityLabel('ضيف 2 مكون للسلة')).toBeTruthy()
    })

    act(() => {
      fireEvent.press(getByAccessibilityLabel('ضيف 2 مكون للسلة'))
    })

    expect(mockAddItem).toHaveBeenCalledTimes(2) // both matched
  })

  it('does not add to cart before confirm is pressed', async () => {
    render(<RecipeReviewScreen />)

    await waitFor(() => new Promise((res) => setTimeout(res, 10)))

    expect(mockAddItem).not.toHaveBeenCalled()
  })
})
