import React from 'react'
import { fireEvent, render, waitFor } from '@testing-library/react-native'
import type { MerchantInventoryProduct } from '@hamama/shared-types'
import {
  INVENTORY_TOGGLE_ERROR,
  InventoryProductRow,
} from '../components/InventoryProductRow'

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
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  inventoryToggleHint: (isAvailable: boolean) =>
    isAvailable ? 'اضغط لإخفاء المنتج' : 'اضغط لإظهار المنتج',
}))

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

describe('InventoryProductRow', () => {
  it('renders Arabic availability labels with an accessible switch', () => {
    const { getByText, getByTestId } = render(
      <InventoryProductRow product={makeProduct()} onToggle={jest.fn()} />,
    )

    expect(getByText('عيش بلدي')).toBeTruthy()
    expect(getByText('LE 5.00')).toBeTruthy()
    expect(getByText('ظاهر للزبائن')).toBeTruthy()
    expect(getByText('متاح')).toBeTruthy()
    expect(getByTestId('availability-toggle-product-001').props.accessibilityRole).toBe('switch')
    expect(getByTestId('availability-toggle-product-001').props.accessibilityState.checked).toBe(true)
  })

  it('optimistically hides an available product on one tap', async () => {
    const onToggle = jest.fn().mockResolvedValue(undefined)
    const { getByTestId, getByText } = render(
      <InventoryProductRow product={makeProduct()} onToggle={onToggle} />,
    )

    fireEvent.press(getByTestId('availability-toggle-product-001'))

    await waitFor(() => {
      expect(onToggle).toHaveBeenCalledWith('product-001', false)
      expect(getByText('مخفي')).toBeTruthy()
      expect(getByText('مخفي عن الزبائن')).toBeTruthy()
    })
  })

  it('restores a hidden product on one tap', async () => {
    const onToggle = jest.fn().mockResolvedValue(undefined)
    const { getByTestId, getByText } = render(
      <InventoryProductRow product={makeProduct({ isAvailable: false })} onToggle={onToggle} />,
    )

    fireEvent.press(getByTestId('availability-toggle-product-001'))

    await waitFor(() => {
      expect(onToggle).toHaveBeenCalledWith('product-001', true)
      expect(getByText('متاح')).toBeTruthy()
      expect(getByText('ظاهر للزبائن')).toBeTruthy()
    })
  })

  it('rolls back optimistic state and shows Arabic error copy when update fails', async () => {
    const onToggle = jest.fn().mockRejectedValue(new Error('network'))
    const { getByTestId, getByText } = render(
      <InventoryProductRow product={makeProduct()} onToggle={onToggle} />,
    )

    fireEvent.press(getByTestId('availability-toggle-product-001'))

    await waitFor(() => {
      expect(getByText(INVENTORY_TOGGLE_ERROR)).toBeTruthy()
      expect(getByText('متاح')).toBeTruthy()
      expect(getByText('ظاهر للزبائن')).toBeTruthy()
    })
  })
})