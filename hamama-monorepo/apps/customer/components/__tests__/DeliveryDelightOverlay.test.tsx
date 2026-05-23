/**
 * DeliveryDelightOverlay unit tests — Story 7.4: First-Order DelightMoment
 *
 * Tests:
 * AC1: Animation phase renders DelightMoment with correct name (non-reduce-motion)
 * AC2: Dismissing the coupon phase calls ackFirstOrderDelight
 * AC3: Coupon reveal appears after animation finishes
 * AC4: reduce-motion path renders static celebratory view instead of Lottie
 * AC5: Arabic RTL text is present throughout
 */
import React from 'react'
import { act, fireEvent, render, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { DeliveryDelightOverlay } from '../DeliveryDelightOverlay'
import type { FirstOrderDelightInfo } from '@hamama/shared-types'

// ── Mocks ─────────────────────────────────────────────────────────────────────

// Mock DelightMoment so we can control onAnimationFinish without Lottie
jest.mock('@hamama/ui', () => {
  const React = require('react')
  const { View, Text, TouchableOpacity } = require('react-native')
  return {
    DelightMoment: ({ name, onAnimationFinish }: { name: string; onAnimationFinish?: () => void }) => (
      <View testID="delight-moment">
        <Text testID="delight-name">{name}</Text>
        <TouchableOpacity testID="finish-animation" onPress={onAnimationFinish}>
          <Text>finish</Text>
        </TouchableOpacity>
      </View>
    ),
    AppTheme: {
      spacing: { sm: 4, md: 8, lg: 16, xl: 24 },
      colors: {
        primary: '#C17D3C',
        text: '#2C1810',
        textSecondary: '#888',
        background: '#FDF6ED',
        surface: '#FFF3E0',
        error: '#C0392B',
        secondary: '#5C6B3A',
      },
      typography: {
        heading1: { fontSize: 24, fontFamily: 'Tajawal-Bold' },
        heading2: { fontSize: 20, fontFamily: 'Tajawal-Bold' },
        body: { fontSize: 16, fontFamily: 'Tajawal-Regular' },
        caption: { fontSize: 12, fontFamily: 'Tajawal-Regular' },
      },
      minTouchTarget: { width: 48, height: 48 },
    },
    lightColors: { background: '#FDF6ED', text: '#2C1810', textSecondary: '#888', primary: '#C17D3C', surface: '#FFF3E0', error: '#C0392B', secondary: '#5C6B3A', terracottaGold: '#C17D3C' },
    spacing: { sm: 4, md: 8, lg: 16, xl: 24 },
  }
})

// Mock useAckFirstOrderDelight
const mockAck = jest.fn()
jest.mock('../../hooks/useAckFirstOrderDelight', () => ({
  useAckFirstOrderDelight: () => ({ mutate: mockAck }),
}))

// Mock AccessibilityInfo
jest.mock('react-native/Libraries/Utilities/AccessibilityInfo', () => ({
  isReduceMotionEnabled: jest.fn().mockResolvedValue(false),
  addEventListener: jest.fn().mockReturnValue({ remove: jest.fn() }),
}))

// ── Fixtures ──────────────────────────────────────────────────────────────────

const ORDER_ID = 'order-123'
const CUSTOMER_NAME = 'أحمد'

function makeDelight(overrides: Partial<FirstOrderDelightInfo['coupon']> = {}): FirstOrderDelightInfo {
  return {
    eligible: true,
    coupon: {
      discountEGP: 20,
      expiresAt: '2026-05-27T00:00:00.000Z',
      ...overrides,
    },
  }
}

function renderOverlay(props: Partial<React.ComponentProps<typeof DeliveryDelightOverlay>> = {}) {
  return render(
    <DeliveryDelightOverlay
      customerName={CUSTOMER_NAME}
      delight={makeDelight()}
      orderId={ORDER_ID}
      {...props}
    />,
  )
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('DeliveryDelightOverlay', () => {
  beforeEach(() => {
    mockAck.mockClear()
    ;(AccessibilityInfo.isReduceMotionEnabled as jest.Mock).mockResolvedValue(false)
  })

  // ── AC1: Animation phase renders DelightMoment ────────────────────────────────

  it('AC1: renders DelightMoment with customer name in animation phase', async () => {
    const { getByTestId } = renderOverlay()

    await waitFor(() => {
      expect(getByTestId('delight-moment')).toBeTruthy()
      expect(getByTestId('delight-name').props.children).toBe(CUSTOMER_NAME)
    })
  })

  // ── AC3: Coupon reveal after animation finishes ───────────────────────────────

  it('AC3: coupon card appears after animation finishes', async () => {
    const { getByTestId, getByText } = renderOverlay()

    await waitFor(() => expect(getByTestId('delight-moment')).toBeTruthy())

    // Simulate animation complete
    await act(async () => {
      fireEvent.press(getByTestId('finish-animation'))
    })

    await waitFor(() => {
      expect(getByText('هدية ثاني طلب 🎁')).toBeTruthy()
      expect(getByText('20 ج.م')).toBeTruthy()
      expect(getByText('خصم على طلبك الجاي')).toBeTruthy()
    })
  })

  // ── AC2: Dismiss calls ack ────────────────────────────────────────────────────

  it('AC2: dismissing coupon card calls ackFirstOrderDelight', async () => {
    const { getByTestId, getByText } = renderOverlay()

    await waitFor(() => expect(getByTestId('delight-moment')).toBeTruthy())

    await act(async () => {
      fireEvent.press(getByTestId('finish-animation'))
    })

    await waitFor(() => expect(getByText('تمام، شكراً! 🙌')).toBeTruthy())

    await act(async () => {
      fireEvent.press(getByText('تمام، شكراً! 🙌'))
    })

    expect(mockAck).toHaveBeenCalledTimes(1)
  })

  // ── AC4: reduce-motion path renders static view ───────────────────────────────

  it('AC4: reduce-motion path shows static celebratory view, not DelightMoment', async () => {
    ;(AccessibilityInfo.isReduceMotionEnabled as jest.Mock).mockResolvedValue(true)

    const { queryByTestId, getByText } = renderOverlay()

    await waitFor(() => {
      // Lottie-based DelightMoment should NOT render
      expect(queryByTestId('delight-moment')).toBeNull()
      // Static confetti emoji rendered
      expect(getByText('🎊🌟🎊')).toBeTruthy()
      // Personalized Arabic message
      expect(getByText(`مبروك يا ${CUSTOMER_NAME}!`)).toBeTruthy()
    })
  })

  // ── AC4: reduce-motion continue button advances to coupon ────────────────────

  it('AC4: tapping "تابع" in static view reveals coupon card', async () => {
    ;(AccessibilityInfo.isReduceMotionEnabled as jest.Mock).mockResolvedValue(true)

    const { getByText } = renderOverlay()

    await waitFor(() => expect(getByText('تابع')).toBeTruthy())

    await act(async () => {
      fireEvent.press(getByText('تابع'))
    })

    await waitFor(() => {
      expect(getByText('هدية ثاني طلب 🎁')).toBeTruthy()
    })
  })

  // ── AC5: Arabic RTL copy present ─────────────────────────────────────────────

  it('AC5: coupon expiry label is rendered in Arabic', async () => {
    const { getByTestId, getByText } = renderOverlay()

    await waitFor(() => expect(getByTestId('delight-moment')).toBeTruthy())

    await act(async () => {
      fireEvent.press(getByTestId('finish-animation'))
    })

    await waitFor(() => {
      // expiresAt: '2026-05-27T00:00:00.000Z' → Arabic formatted
      expect(
        getByText((content) => content.includes('تنتهي في')),
      ).toBeTruthy()
    })
  })

  // ── coupon with null expiresAt — no expiry label ──────────────────────────────

  it('renders coupon without expiry label when expiresAt is null', async () => {
    const { getByTestId, queryByText } = renderOverlay({
      delight: makeDelight({ expiresAt: null } as any),
    })

    await waitFor(() => expect(getByTestId('delight-moment')).toBeTruthy())

    await act(async () => {
      fireEvent.press(getByTestId('finish-animation'))
    })

    await waitFor(() => {
      expect(queryByText((content) => content.includes('تنتهي في'))).toBeNull()
    })
  })
})
