/**
 * a11y-talkback.spec.tsx — Story 10.2: TalkBack Arabic Screen Reader Support
 *
 * Verifies key driver components have correct Arabic accessibility labels.
 *
 * AC1: Every interactive control has an Arabic accessibilityLabel.
 * AC2: Icon-only actions (map button, pickup CTA) have Arabic labels.
 * AC3: Dynamic values (stop progress) are included in labels.
 */
import React from 'react'
import { render } from '@testing-library/react-native'
import { AssignmentCard } from '../components/AssignmentCard'
import { DriverRouteCard } from '../components/DriverRouteCard'

// ── Mocks ─────────────────────────────────────────────────────────────────────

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
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  routeProgressLabel: (confirmed, total) =>
    `تقدم المسار: ${confirmed} من ${total} محطات تم استلامها`,
}))

jest.mock('react-native/Libraries/Modal/Modal', () => {
  const { View } = require('react-native')
  return ({ children, visible }: { children: React.ReactNode; visible: boolean }) =>
    visible ? <View>{children}</View> : null
})

// ── Fixtures ──────────────────────────────────────────────────────────────────

const ASSIGNMENT_EVENT: DriverAssignmentEvent = {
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
      {
        stopOrder: 1, merchantId: 'm1', merchantName: 'محل النور',
        itemCount: 2, distanceKm: 1.2, lat: null, lng: null,
      },
      {
        stopOrder: 2, merchantId: 'm2', merchantName: 'بقالة السعادة',
        itemCount: 1, distanceKm: 0.8, lat: null, lng: null,
      },
    ],
    neighborhoodId: 'nbr-1',
    estimatedEarningsEGP: 15,
  },
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
}

const DRIVER_ROUTE: DriverRoute = {
  orderId: 'order-1',
  stops: [
    {
      stopOrder: 1, merchantId: 'm1', merchantName: 'محل النور',
      itemCount: 2, distanceKm: 1.2, lat: null, lng: null,
    },
    {
      stopOrder: 2, merchantId: 'm2', merchantName: 'بقالة السعادة',
      itemCount: 1, distanceKm: 0.8, lat: null, lng: null,
    },
  ],
  neighborhoodId: 'nbr-1',
  estimatedEarningsEGP: 15,
}

// ── AssignmentCard ────────────────────────────────────────────────────────────

describe('AssignmentCard — AC1 (accept/ignore buttons have Arabic labels)', () => {
  it('قبول button has accessibilityLabel', () => {
    const { getByRole } = render(
      <AssignmentCard
        event={ASSIGNMENT_EVENT}
        status="pending"
        onAccept={jest.fn()}
        onIgnore={jest.fn()}
      />,
    )
    const acceptBtn = getByRole('button', { name: 'قبول الطلب' })
    expect(acceptBtn).toBeTruthy()
  })

  it('تجاهل button has accessibilityLabel', () => {
    const { getByRole } = render(
      <AssignmentCard
        event={ASSIGNMENT_EVENT}
        status="pending"
        onAccept={jest.fn()}
        onIgnore={jest.fn()}
      />,
    )
    const ignoreBtn = getByRole('button', { name: 'تجاهل الطلب' })
    expect(ignoreBtn).toBeTruthy()
  })

  it('قبول button has accessibilityHint opening route screen (AC2)', () => {
    const { getByRole } = render(
      <AssignmentCard
        event={ASSIGNMENT_EVENT}
        status="pending"
        onAccept={jest.fn()}
        onIgnore={jest.fn()}
      />,
    )
    const acceptBtn = getByRole('button', { name: 'قبول الطلب' })
    expect(acceptBtn.props.accessibilityHint).toBeTruthy()
  })
})

// ── DriverRouteCard ───────────────────────────────────────────────────────────

describe('DriverRouteCard — AC2/AC3 (stop labels + dynamic progress)', () => {
  it('map icon buttons have Arabic accessibilityLabel per stop (AC2)', () => {
    const { getAllByRole } = render(
      <DriverRouteCard route={DRIVER_ROUTE} />,
    )
    const buttons = getAllByRole('button')
    const mapBtns = buttons.filter((b) =>
      (b.props.accessibilityLabel as string)?.includes('افتح الخريطة'),
    )
    expect(mapBtns.length).toBe(2)
    expect(mapBtns[0].props.accessibilityLabel).toContain('محل النور')
    expect(mapBtns[1].props.accessibilityLabel).toContain('بقالة السعادة')
  })

  it('pickup CTA buttons include merchant name (AC1/AC2)', () => {
    const { getAllByRole } = render(
      <DriverRouteCard route={DRIVER_ROUTE} onConfirmPickup={jest.fn()} />,
    )
    const buttons = getAllByRole('button')
    const pickupBtns = buttons.filter((b) =>
      (b.props.accessibilityLabel as string)?.startsWith('استلمت من'),
    )
    expect(pickupBtns.length).toBe(2)
    expect(pickupBtns[0].props.accessibilityLabel).toContain('محل النور')
  })

  it('subtitle text has dynamic progress accessibilityLabel (AC3)', () => {
    const confirmedMerchantIds = new Set(['m1'])
    const { UNSAFE_root } = render(
      <DriverRouteCard
        route={DRIVER_ROUTE}
        confirmedMerchantIds={confirmedMerchantIds}
      />,
    )
    const subtitleNode = UNSAFE_root.findAll(
      (n) =>
        typeof n.props.accessibilityLabel === 'string' &&
        n.props.accessibilityLabel.includes('تقدم المسار'),
    )[0]
    expect(subtitleNode).toBeDefined()
    expect(subtitleNode.props.accessibilityLabel).toContain('1')
    expect(subtitleNode.props.accessibilityLabel).toContain('2')
  })
})
