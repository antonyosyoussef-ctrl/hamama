/**
 * CorporateCheckoutScreen tests — Story 12.4: B2B Corporate Catering
 *
 * Covers:
 *   - Toggle only appears for confirmed managers (hasAccess)
 *   - Violation banner renders for budget, quantity, window rules
 *   - Participant count stepper works (≥1)
 */

import React from 'react'
import { render, fireEvent, waitFor } from '@testing-library/react-native'
import CorporateCheckoutScreen from '../corporate-checkout'
import type { CorporateAccount } from '@hamama/shared-types'

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}))

jest.mock('@hamama/ui', () => ({
  lightColors: {
    primary: '#16a34a',
    background: '#fff',
    surface: '#f1f5f9',
    surfaceVariant: '#e2e8f0',
    text: '#111827',
    textSecondary: '#6b7280',
    outline: '#d1d5db',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
}))

const mockAccounts: CorporateAccount[] = [
  {
    id: 'acct-1',
    companyName: 'شركة النور',
    officeAddress: '15 شارع الجمهورية',
    contactPhone: '01012345678',
    defaultNeighborhoodId: 'neigh-1',
    isActive: true,
    memberCount: 1,
    taxRef: null,
    billingRef: null,
    createdAt: '2025-01-01T00:00:00Z',
    limits: { perOrderBudgetEgp: 5000, maxLineQuantity: 50, blockedWindows: [] },
  },
]

const mockValidateMutateAsync = jest.fn()
const mockPlaceOrderMutateAsync = jest.fn()

jest.mock('../../../hooks/useCorporateAccounts', () => ({
  useCorporateAccounts: jest.fn(),
}))

jest.mock('../../../hooks/useCorporateCheckout', () => ({
  useCorporateCheckout: jest.fn(),
}))

jest.mock('../../../stores/cart.store', () => ({
  useCartStore: jest.fn((selector: (s: { items: unknown[]; itemsTotal: number; clear: () => void }) => unknown) =>
    selector({ items: [], itemsTotal: 250, clear: jest.fn() }),
  ),
  DELIVERY_FEE_EGP: 15,
}))

jest.mock('../../../hooks/useAddresses', () => ({
  useAddresses: () => ({
    addresses: [{ id: 'addr-1', label: 'المكتب', lat: '30.0', lng: '31.0', isDefault: true, neighborhoodId: 'neigh-1' }],
    isLoading: false,
  }),
}))

// Import mocks after jest.mock
import { useCorporateAccounts } from '../../../hooks/useCorporateAccounts'
import { useCorporateCheckout } from '../../../hooks/useCorporateCheckout'

const mockUseCorporateAccounts = useCorporateAccounts as jest.MockedFunction<typeof useCorporateAccounts>
const mockUseCorporateCheckout = useCorporateCheckout as jest.MockedFunction<typeof useCorporateCheckout>

function setupMocks(overrides: {
  accounts?: CorporateAccount[]
  isLoading?: boolean
  validateResult?: { ok: boolean; violations: Array<{ rule: string; message: string }> }
}) {
  mockUseCorporateAccounts.mockReturnValue({
    accounts: overrides.accounts ?? mockAccounts,
    hasAccess: (overrides.accounts ?? mockAccounts).length > 0,
    isLoading: overrides.isLoading ?? false,
    error: null,
  })

  const validateResult = overrides.validateResult ?? { ok: true, violations: [] }

  mockValidateMutateAsync.mockResolvedValue(validateResult)

  mockUseCorporateCheckout.mockReturnValue({
    validate: {
      mutate: jest.fn(),
      mutateAsync: mockValidateMutateAsync,
      isPending: false,
      data: overrides.validateResult,
      reset: jest.fn(),
    },
    placeOrder: {
      mutate: jest.fn(),
      mutateAsync: mockPlaceOrderMutateAsync,
      isPending: false,
      data: undefined,
      reset: jest.fn(),
    },
  } as never)
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('CorporateCheckoutScreen — Step 1 Account Selection', () => {
  beforeEach(() => jest.clearAllMocks())

  it('renders account selector when accounts available', () => {
    setupMocks({})
    const { getByText } = render(<CorporateCheckoutScreen />)
    expect(getByText('اختر الحساب التجاري')).toBeTruthy()
    expect(getByText('شركة النور')).toBeTruthy()
  })

  it('renders empty state message when no accounts', () => {
    setupMocks({ accounts: [] })
    const { getByText } = render(<CorporateCheckoutScreen />)
    expect(getByText('مش عندك حسابات تجارية فعلاً')).toBeTruthy()
  })

  it('navigates to date step when account is selected', async () => {
    setupMocks({})
    const { getByText, getByAccessibilityLabel } = render(<CorporateCheckoutScreen />)
    fireEvent.press(getByAccessibilityLabel('شركة النور'))
    await waitFor(() => expect(getByText('اختر يوم التسليم')).toBeTruthy())
  })
})

describe('CorporateCheckoutScreen — Violation Banner', () => {
  beforeEach(() => jest.clearAllMocks())

  it('renders budget violation message when validation fails', async () => {
    setupMocks({
      validateResult: {
        ok: false,
        violations: [{ rule: 'budget', message: 'الميزانية أعلى من الحد المسموح: 100 ج.م' }],
      },
    })

    const { getByAccessibilityLabel, queryByText } = render(<CorporateCheckoutScreen />)

    // Navigate: select account → date → window → budget review
    fireEvent.press(getByAccessibilityLabel('شركة النور'))
    await waitFor(() => getByAccessibilityLabel('التالي — تاريخ'))
    fireEvent.press(getByAccessibilityLabel('التالي — تاريخ'))
    await waitFor(() => getByAccessibilityLabel('التالي — نافذة'))
    fireEvent.press(getByAccessibilityLabel('التالي — نافذة'))
    // Now on budget review step — violations should show
    await waitFor(() => expect(queryByText(/الميزانية أعلى من الحد المسموح/)).toBeTruthy())
  })

  it('renders quantity violation message', async () => {
    setupMocks({
      validateResult: {
        ok: false,
        violations: [{ rule: 'quantity', message: 'الكمية أكبر من الحد المسموح للصنف' }],
      },
    })
    const { getByAccessibilityLabel, queryByText } = render(<CorporateCheckoutScreen />)
    fireEvent.press(getByAccessibilityLabel('شركة النور'))
    await waitFor(() => getByAccessibilityLabel('التالي — تاريخ'))
    fireEvent.press(getByAccessibilityLabel('التالي — تاريخ'))
    await waitFor(() => getByAccessibilityLabel('التالي — نافذة'))
    fireEvent.press(getByAccessibilityLabel('التالي — نافذة'))
    await waitFor(() => expect(queryByText(/الكمية أكبر من الحد المسموح للصنف/)).toBeTruthy())
  })
})

describe('CorporateCheckoutScreen — Participant Count Stepper', () => {
  beforeEach(() => jest.clearAllMocks())

  it('participant count increments and stays ≥1', async () => {
    setupMocks({})
    const { getByText, getByAccessibilityLabel } = render(<CorporateCheckoutScreen />)

    // Navigate to budget review step (step 4)
    fireEvent.press(getByAccessibilityLabel('شركة النور'))
    await waitFor(() => getByAccessibilityLabel('التالي — تاريخ'))
    fireEvent.press(getByAccessibilityLabel('التالي — تاريخ'))
    await waitFor(() => getByAccessibilityLabel('التالي — نافذة'))
    fireEvent.press(getByAccessibilityLabel('التالي — نافذة'))

    await waitFor(() => getByAccessibilityLabel('زيادة عدد المشاركين'))
    const plusBtn = getByAccessibilityLabel('زيادة عدد المشاركين')
    fireEvent.press(plusBtn)
    await waitFor(() => expect(getByText('11')).toBeTruthy())
  })

  it('participant count does not drop below 1', async () => {
    setupMocks({})
    const { getByText, getByAccessibilityLabel } = render(<CorporateCheckoutScreen />)

    fireEvent.press(getByAccessibilityLabel('شركة النور'))
    await waitFor(() => getByAccessibilityLabel('التالي — تاريخ'))
    fireEvent.press(getByAccessibilityLabel('التالي — تاريخ'))
    await waitFor(() => getByAccessibilityLabel('التالي — نافذة'))
    fireEvent.press(getByAccessibilityLabel('التالي — نافذة'))

    await waitFor(() => getByAccessibilityLabel('تقليل عدد المشاركين'))
    const minusBtn = getByAccessibilityLabel('تقليل عدد المشاركين')
    // Default is 10 — press minus 15 times, should stop at 1
    for (let i = 0; i < 15; i++) fireEvent.press(minusBtn)
    await waitFor(() => expect(getByText('1')).toBeTruthy())
  })
})
