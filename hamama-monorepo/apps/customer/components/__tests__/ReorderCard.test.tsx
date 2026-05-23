/**
 * ReorderCard unit tests — Story 3.3 AC6
 */
import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'
import { ReorderCard } from '../ReorderCard'
import type { LastOrderSummary } from '@hamama/shared-types'

const mockOrder: LastOrderSummary = {
  orderId: 'order-001',
  itemCount: 5,
  totalAmount: 150.0,
  createdAt: '2026-04-10T14:00:00Z',
}

describe('ReorderCard', () => {
  it('renders order summary when lastOrder provided', () => {
    const onReorder = jest.fn()
    const { getByText } = render(
      <ReorderCard lastOrder={mockOrder} onReorder={onReorder} />,
    )

    expect(getByText('إعادة الطلب')).toBeTruthy()
    expect(getByText('5 منتج — 150.00 ج.م')).toBeTruthy()
    expect(getByText('اطلب تاني')).toBeTruthy()
  })

  it('returns null when lastOrder is null', () => {
    const onReorder = jest.fn()
    const { toJSON } = render(
      <ReorderCard lastOrder={null} onReorder={onReorder} />,
    )

    expect(toJSON()).toBeNull()
  })

  it('calls onReorder when CTA button pressed', () => {
    const onReorder = jest.fn()
    const { getByText } = render(
      <ReorderCard lastOrder={mockOrder} onReorder={onReorder} />,
    )

    fireEvent.press(getByText('اطلب تاني'))
    expect(onReorder).toHaveBeenCalledTimes(1)
  })
})
