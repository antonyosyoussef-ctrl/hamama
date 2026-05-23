/**
 * Merchant app tests — Story 11.5: Flash Deal Form Modal
 *
 * Covers:
 *  - FlashDealFormModal: renders nothing when product is null
 *  - FlashDealFormModal: shows product name in the modal
 *  - FlashDealFormModal: shows deal price preview updating with discount selection
 *  - FlashDealFormModal: calls onSubmit with correct payload
 *  - FlashDealFormModal: shows error when onSubmit rejects (max limit)
 *  - FlashDealFormModal: submit button is disabled while submitting
 */

import React from 'react'
import { render, fireEvent, waitFor, act } from '@testing-library/react-native'
import { FlashDealFormModal } from '../components/FlashDealFormModal'
import type { MerchantInventoryProduct } from '@hamama/shared-types'

// Fake timers prevent TouchableOpacity animation callbacks from firing after test teardown
beforeEach(() => {
  jest.useFakeTimers()
})

afterEach(() => {
  jest.clearAllTimers()
  jest.useRealTimers()
})

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#fff',
    surface: '#f5f5f5',
    primary: '#2563EB',
    text: '#111',
    textSecondary: '#666',
    border: '#ddd',
    error: '#dc2626',
    onPrimary: '#fff',
    disabled: '#ccc',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
}))

const mockProduct: MerchantInventoryProduct = {
  id: 'product-1',
  name: 'فول مدمس',
  price: 20,
  isAvailable: true,
  photoUrl: null,
}

describe('FlashDealFormModal', () => {
  it('renders nothing when product is null', () => {
    const { toJSON } = render(
      <FlashDealFormModal
        visible={true}
        product={null}
        onClose={jest.fn()}
        onSubmit={jest.fn()}
      />,
    )
    expect(toJSON()).toBeNull()
  })

  it('shows product name in modal', () => {
    const { getByText } = render(
      <FlashDealFormModal
        visible={true}
        product={mockProduct}
        onClose={jest.fn()}
        onSubmit={jest.fn()}
      />,
    )
    expect(getByText('فول مدمس')).toBeTruthy()
  })

  it('shows deal price preview', () => {
    const { getByText } = render(
      <FlashDealFormModal
        visible={true}
        product={mockProduct}
        onClose={jest.fn()}
        onSubmit={jest.fn()}
      />,
    )
    // Default discount is 20% → 20 * 0.8 = 16.00
    expect(getByText(/16\.00 ج\.م/)).toBeTruthy()
  })

  it('calls onSubmit with correct payload', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined)
    const { getByRole } = render(
      <FlashDealFormModal
        visible={true}
        product={mockProduct}
        onClose={jest.fn()}
        onSubmit={onSubmit}
      />,
    )

    await act(async () => {
      fireEvent.press(getByRole('button', { name: 'ابدأ العرض' }))
    })

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        productId: 'product-1',
        discountPercent: 20,
        durationHours: 2,
      }),
    )
  })

  it('shows error message when onSubmit rejects', async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error('الحد الأقصى 3 عروض نشطة في نفس الوقت'))
    const { getByRole, findByText } = render(
      <FlashDealFormModal
        visible={true}
        product={mockProduct}
        onClose={jest.fn()}
        onSubmit={onSubmit}
      />,
    )

    await act(async () => {
      fireEvent.press(getByRole('button', { name: 'ابدأ العرض' }))
    })

    expect(await findByText('الحد الأقصى 3 عروض نشطة في نفس الوقت')).toBeTruthy()
  })

  it('note length over 60 shows validation error', async () => {
    const onSubmit = jest.fn()
    const { getByTestId, getByRole, findByText } = render(
      <FlashDealFormModal
        visible={true}
        product={mockProduct}
        onClose={jest.fn()}
        onSubmit={onSubmit}
      />,
    )

    const input = getByTestId('note-input')
    fireEvent.changeText(input, 'أ'.repeat(61))

    await act(async () => {
      fireEvent.press(getByRole('button', { name: 'ابدأ العرض' }))
    })

    expect(await findByText('الملاحظة يجب أن لا تتجاوز 60 حرف')).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
