/**
 * Tests for OrderAlertModal — Story 5.3 AC4
 *
 * Covers:
 * - Modal is not visible when alert is null (no accept button rendered)
 * - Renders item count and total amount summary when alert is provided
 * - Shows countdown text when acceptance window is active
 * - Calls onAccept with orderId when قبول button is pressed
 * - Calls onDismiss when تجاهل link is pressed
 * - Shows expired text and disables accept button when window has passed
 * - Auto-dismisses 3 seconds after expiry (fake timers)
 */
import React from 'react'
import { act, render, fireEvent } from '@testing-library/react-native'
import { OrderAlertModal } from '../components/OrderAlertModal'
import type { OrderAlertData } from '../components/OrderAlertModal'

// ─── Mocks ───────────────────────────────────────────────────────────────────

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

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
}))

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeFutureAlert(secondsFromNow = 180): OrderAlertData {
  return {
    orderId: 'ord-test-001',
    merchantId: 'mer-test-001',
    itemCount: 3,
    totalAmount: 149.5,
    expiresAt: new Date(Date.now() + secondsFromNow * 1000).toISOString(),
  }
}

function makeExpiredAlert(): OrderAlertData {
  return {
    orderId: 'ord-test-expired',
    merchantId: 'mer-test-001',
    itemCount: 2,
    totalAmount: 75.0,
    expiresAt: new Date(Date.now() - 5000).toISOString(), // 5 seconds in the past
  }
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('OrderAlertModal', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.runOnlyPendingTimers()
    jest.useRealTimers()
  })

  // ── AC4: hidden when alert is null ──────────────────────────────────────────

  it('does not render accept button when alert is null', () => {
    const { queryByRole } = render(
      <OrderAlertModal
        alert={null}
        onAccept={jest.fn()}
        onDismiss={jest.fn()}
      />,
    )
    // Modal visible={false} — accept button should not be found
    expect(queryByRole('button', { name: 'قبول الأوردر' })).toBeNull()
  })

  // ── AC4: order summary rendered ─────────────────────────────────────────────

  it('renders item count and total amount when alert is provided', () => {
    const { getByText } = render(
      <OrderAlertModal
        alert={makeFutureAlert()}
        onAccept={jest.fn()}
        onDismiss={jest.fn()}
      />,
    )
    expect(getByText('3 منتج')).toBeTruthy()
    expect(getByText('LE 149.50')).toBeTruthy()
  })

  it('renders countdown text when acceptance window is active', () => {
    const { getByText } = render(
      <OrderAlertModal
        alert={makeFutureAlert(180)}
        onAccept={jest.fn()}
        onDismiss={jest.fn()}
      />,
    )
    // Should show "متبقي X:XX للقبول" pattern
    const countdownNode = getByText(/متبقي \d+:\d+ للقبول/)
    expect(countdownNode).toBeTruthy()
  })

  // ── AC3: accept action ───────────────────────────────────────────────────────

  it('calls onAccept with orderId when قبول is pressed', async () => {
    const onAccept = jest.fn().mockResolvedValue(undefined)
    const onDismiss = jest.fn()
    const { getByRole } = render(
      <OrderAlertModal
        alert={makeFutureAlert()}
        onAccept={onAccept}
        onDismiss={onDismiss}
      />,
    )
    const acceptButton = getByRole('button', { name: 'قبول الأوردر' })
    await act(async () => {
      fireEvent.press(acceptButton)
    })
    expect(onAccept).toHaveBeenCalledWith('ord-test-001')
  })

  it('calls onDismiss after successful accept', async () => {
    const onAccept = jest.fn().mockResolvedValue(undefined)
    const onDismiss = jest.fn()
    const { getByRole } = render(
      <OrderAlertModal
        alert={makeFutureAlert()}
        onAccept={onAccept}
        onDismiss={onDismiss}
      />,
    )
    await act(async () => {
      fireEvent.press(getByRole('button', { name: 'قبول الأوردر' }))
    })
    expect(onDismiss).toHaveBeenCalled()
  })

  // ── تجاهل dismiss ───────────────────────────────────────────────────────────

  it('calls onDismiss when تجاهل is pressed', () => {
    const onDismiss = jest.fn()
    const { getByRole } = render(
      <OrderAlertModal
        alert={makeFutureAlert()}
        onAccept={jest.fn()}
        onDismiss={onDismiss}
      />,
    )
    fireEvent.press(getByRole('button', { name: 'تجاهل الأوردر' }))
    expect(onDismiss).toHaveBeenCalled()
  })

  // ── AC5: expired state ───────────────────────────────────────────────────────

  it('shows expired message and disables accept button when window has passed', () => {
    const { getByText, getByRole } = render(
      <OrderAlertModal
        alert={makeExpiredAlert()}
        onAccept={jest.fn()}
        onDismiss={jest.fn()}
      />,
    )
    expect(getByText('انتهى وقت القبول - الأوردر راح لتاجر تاني')).toBeTruthy()
    const button = getByRole('button', { name: 'قبول الأوردر' })
    expect(button.props.accessibilityState?.disabled ?? button.props.disabled).toBe(true)
  })

  it('does not call onAccept when accept button is pressed after expiry', async () => {
    const onAccept = jest.fn()
    const { getByRole } = render(
      <OrderAlertModal
        alert={makeExpiredAlert()}
        onAccept={onAccept}
        onDismiss={jest.fn()}
      />,
    )
    await act(async () => {
      fireEvent.press(getByRole('button', { name: 'قبول الأوردر' }))
    })
    expect(onAccept).not.toHaveBeenCalled()
  })

  // ── AC5: auto-dismiss after expiry ───────────────────────────────────────────

  it('auto-dismisses 3 seconds after expiry', async () => {
    const onDismiss = jest.fn()
    render(
      <OrderAlertModal
        alert={makeExpiredAlert()}
        onAccept={jest.fn()}
        onDismiss={onDismiss}
      />,
    )
    // Expired alert triggers auto-dismiss after 3000ms
    await act(async () => {
      jest.advanceTimersByTime(3500)
    })
    expect(onDismiss).toHaveBeenCalled()
  })
})
