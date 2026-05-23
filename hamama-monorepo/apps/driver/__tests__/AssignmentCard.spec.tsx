/**
 * Tests for AssignmentCard — Story 6.1: Driver Assignment & Multi-Stop Route Display
 *
 * Covers:
 * - AC1: Renders merchant names, estimated earnings, قبول/تجاهل buttons
 * - AC3: Calls onAccept/onIgnore handlers
 * - Disables buttons during accepting state
 * - Shows error message when status is 'error'
 * - Accessibility: Arabic labels on buttons
 */
import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'
import { AssignmentCard } from '../components/AssignmentCard'
import type { DriverAssignmentEvent } from '@hamama/shared-types'

// Mock @hamama/ui
jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#ffffff',
    text: '#111827',
    textSecondary: '#6b7280',
    primary: '#2563eb',
    border: '#e5e7eb',
    error: '#dc2626',
    surface: '#f5f5f5',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
}))

// Mock Modal to render children directly in tests
jest.mock('react-native/Libraries/Modal/Modal', () => {
  const { View } = require('react-native')
  return ({ children, visible }: { children: React.ReactNode; visible: boolean }) =>
    visible ? <View>{children}</View> : null
})

const mockEvent: DriverAssignmentEvent = {
  eventId: 'evt-1',
  timestamp: '2026-04-25T10:00:00.000Z',
  neighborhoodId: 'nbr-1',
  orderId: 'order-1',
  driverId: 'driver-1',
  merchantNames: ['محل النور', 'بقالة السعادة'],
  estimatedEarningsEGP: 15,
  route: {
    orderId: 'order-1',
    stops: [
      { stopOrder: 1, merchantId: 'm1', merchantName: 'محل النور', itemCount: 2, distanceKm: 0, lat: null, lng: null },
      { stopOrder: 2, merchantId: 'm2', merchantName: 'بقالة السعادة', itemCount: 1, distanceKm: 0, lat: null, lng: null },
    ],
    neighborhoodId: 'nbr-1',
    estimatedEarningsEGP: 15,
  },
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
}

describe('AssignmentCard (Story 6.1 AC1, AC3)', () => {
  it('renders merchant names and estimated earnings', () => {
    const { getByText } = render(
      <AssignmentCard
        event={mockEvent}
        status="pending"
        onAccept={jest.fn()}
        onIgnore={jest.fn()}
      />,
    )

    expect(getByText('محل النور')).toBeTruthy()
    expect(getByText('بقالة السعادة')).toBeTruthy()
    expect(getByText('15 ج.م')).toBeTruthy()
  })

  it('renders قبول and تجاهل buttons', () => {
    const { getByText } = render(
      <AssignmentCard
        event={mockEvent}
        status="pending"
        onAccept={jest.fn()}
        onIgnore={jest.fn()}
      />,
    )

    expect(getByText('قبول')).toBeTruthy()
    expect(getByText('تجاهل')).toBeTruthy()
  })

  it('calls onAccept when قبول is pressed', () => {
    const onAccept = jest.fn()
    const { getByText } = render(
      <AssignmentCard
        event={mockEvent}
        status="pending"
        onAccept={onAccept}
        onIgnore={jest.fn()}
      />,
    )

    fireEvent.press(getByText('قبول'))
    expect(onAccept).toHaveBeenCalledTimes(1)
  })

  it('calls onIgnore when تجاهل is pressed', () => {
    const onIgnore = jest.fn()
    const { getByText } = render(
      <AssignmentCard
        event={mockEvent}
        status="pending"
        onAccept={jest.fn()}
        onIgnore={onIgnore}
      />,
    )

    fireEvent.press(getByText('تجاهل'))
    expect(onIgnore).toHaveBeenCalledTimes(1)
  })

  it('disables both buttons while accepting', () => {
    const onAccept = jest.fn()
    const onIgnore = jest.fn()
    const { getByAccessibilityHint, getByAccessibilityLabel } = render(
      <AssignmentCard
        event={mockEvent}
        status="accepting"
        onAccept={onAccept}
        onIgnore={onIgnore}
      />,
    )

    // Buttons are disabled — pressing them should not call handlers
    fireEvent.press(getByAccessibilityLabel('قبول الطلب'))
    fireEvent.press(getByAccessibilityLabel('تجاهل الطلب'))
    expect(onAccept).not.toHaveBeenCalled()
    expect(onIgnore).not.toHaveBeenCalled()
  })

  it('shows error message when status is error', () => {
    const { getByText } = render(
      <AssignmentCard
        event={mockEvent}
        status="error"
        errorMessage="خطأ في الاتصال، حاول تاني"
        onAccept={jest.fn()}
        onIgnore={jest.fn()}
      />,
    )

    expect(getByText('خطأ في الاتصال، حاول تاني')).toBeTruthy()
  })
})
