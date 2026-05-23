/**
 * a11y-talkback.spec.tsx — Story 10.2: TalkBack Arabic Screen Reader Support
 *
 * Verifies key merchant components have correct Arabic accessibility labels
 * and that AccessibilityInfo.announceForAccessibility fires on toggle errors.
 *
 * AC1: Every interactive control has an Arabic accessibilityLabel.
 * AC2: Icon-only actions (inventory toggle) include their purpose.
 * AC5: announceForAccessibility fires when inventory toggle fails.
 */
import React from 'react'
import { render, fireEvent, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import {
  INVENTORY_TOGGLE_ERROR,
  InventoryProductRow,
} from '../components/InventoryProductRow'
import { OrderCard } from '../components/OrderCard'

// ── Mocks ─────────────────────────────────────────────────────────────────────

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
  inventoryToggleHint: (isAvailable) =>
    isAvailable ? 'اضغط لإخفاء المنتج عن الزبائن' : 'اضغط لإظهار المنتج للزبائن',
}))

const announceForAccessibilitySpy = jest
  .spyOn(AccessibilityInfo, 'announceForAccessibility')
  .mockImplementation(() => undefined)

afterEach(() => {
  announceForAccessibilitySpy.mockClear()
})

// ── Fixtures ──────────────────────────────────────────────────────────────────

function makeProduct(overrides: Partial<MerchantInventoryProduct> = {}): MerchantInventoryProduct {
  return {
    id: 'product-001',
    name: 'عيش بلدي',
    category: 'grocery',
    price: 5,
    isAvailable: true,
    neighborhoodId: 'neighborhood-001',
    photoUrl: null,
    updatedAt: '2026-04-25T10:00:00.000Z',
    ...overrides,
  }
}

const MERCHANT_ORDER: MerchantOrder = {
  orderId: 'order-01',
  customerPhone: '01012345678',
  items: [
    { name: 'عيش بلدي', quantity: 2 },
    { name: 'جبنة بيضاء', quantity: 1 },
  ],
  totalAmount: 35,
  createdAt: new Date().toISOString(),
}

// ── InventoryProductRow ───────────────────────────────────────────────────────

describe('InventoryProductRow — AC1/AC2 (switch label + hint)', () => {
  it('toggle has Arabic accessibilityLabel including product name', () => {
    const { getByTestId } = render(
      <InventoryProductRow product={makeProduct()} onToggle={jest.fn()} />,
    )
    const toggle = getByTestId('availability-toggle-product-001')
    expect(toggle.props.accessibilityLabel).toContain('عيش بلدي')
    expect(/[\u0600-\u06FF]/.test(toggle.props.accessibilityLabel as string)).toBe(true)
  })

  it('toggle has Arabic accessibilityHint (AC2)', () => {
    const { getByTestId } = render(
      <InventoryProductRow product={makeProduct()} onToggle={jest.fn()} />,
    )
    const toggle = getByTestId('availability-toggle-product-001')
    expect(toggle.props.accessibilityHint).toBeTruthy()
    expect(/[\u0600-\u06FF]/.test(toggle.props.accessibilityHint as string)).toBe(true)
  })
})

describe('InventoryProductRow — AC5 (announceForAccessibility on toggle error)', () => {
  it('announces error when toggle fails (AC5)', async () => {
    const onToggle = jest.fn().mockRejectedValue(new Error('network'))
    const { getByTestId } = render(
      <InventoryProductRow product={makeProduct()} onToggle={onToggle} />,
    )

    fireEvent.press(getByTestId('availability-toggle-product-001'))

    await waitFor(() => {
      expect(announceForAccessibilitySpy).toHaveBeenCalledWith(INVENTORY_TOGGLE_ERROR)
    })
  })
})

// ── OrderCard ─────────────────────────────────────────────────────────────────

describe('OrderCard — AC1 (action buttons have Arabic labels)', () => {
  it('accept button has Arabic accessibilityLabel', () => {
    const { getByRole } = render(
      <OrderCard
        order={MERCHANT_ORDER}
        mode="new"
        onActionSuccess={jest.fn()}
        isOffline={false}
      />,
    )
    const btn = getByRole('button', { name: 'قبول' })
    expect(btn).toBeTruthy()
    expect(btn.props.accessibilityLabel).toContain('قبول')
  })

  it('detail button has Arabic accessibilityLabel', () => {
    const { getByRole } = render(
      <OrderCard
        order={MERCHANT_ORDER}
        mode="new"
        onActionSuccess={jest.fn()}
        onDetailPress={jest.fn()}
        isOffline={false}
      />,
    )
    const btn = getByRole('button', { name: 'عرض التفاصيل' })
    expect(btn).toBeTruthy()
  })

  it('mark-ready button has Arabic accessibilityLabel', () => {
    const { getByRole } = render(
      <OrderCard
        order={MERCHANT_ORDER}
        mode="ready"
        onActionSuccess={jest.fn()}
        isOffline={false}
      />,
    )
    const btn = getByRole('button', { name: 'جاهز للاستلام' })
    expect(btn).toBeTruthy()
  })
})
