/**
 * EmojiRatingWidget unit tests — Story 7.2: One-Tap Emoji Rating Flow
 *
 * Tests:
 * AC1:  Bottom sheet renders all five emoji options
 * AC2:  One-tap submit → calls onSubmit, shows thank-you, then dismisses
 * AC3:  Dismiss without rating → calls onDismiss (no submit)
 * AC5:  Optional review field hidden by default; revealed on toggle
 * Extra: Error message displayed when submitError prop is set
 * Extra: All emoji buttons disabled while isSubmitting
 */
import React from 'react'
import { act, fireEvent, render, waitFor } from '@testing-library/react-native'
import { EmojiRatingWidget } from '../EmojiRatingWidget'
import type { EmojiRatingValue } from '@hamama/shared-types'

// ── Mock expo-haptics (optional dep) ─────────────────────────────────────────
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'light' },
}))

// ── Mock AccessibilityInfo ────────────────────────────────────────────────────
jest.mock('react-native/Libraries/Utilities/AccessibilityInfo', () => ({
  isReduceMotionEnabled: jest.fn().mockResolvedValue(false),
  addEventListener: jest.fn().mockReturnValue({ remove: jest.fn() }),
}))

// ── Fixtures ──────────────────────────────────────────────────────────────────

const ORDER_ID = 'order-abc-123'

function renderWidget(props: Partial<React.ComponentProps<typeof EmojiRatingWidget>> = {}) {
  const onSubmit = jest.fn().mockResolvedValue(undefined)
  const onDismiss = jest.fn()

  const result = render(
    <EmojiRatingWidget
      orderId={ORDER_ID}
      visible={true}
      onSubmit={onSubmit}
      onDismiss={onDismiss}
      {...props}
    />,
  )

  return { ...result, onSubmit, onDismiss }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('EmojiRatingWidget', () => {
  // ── AC1: All five emoji options render ───────────────────────────────────────
  it('AC1: renders title and five emoji buttons', () => {
    const { getByText } = renderWidget()

    expect(getByText('كيف كانت توصيلتك؟')).toBeTruthy()
    // Arabic accessibility labels
    expect(getByText('سيء جداً')).toBeTruthy()
    expect(getByText('سيء')).toBeTruthy()
    expect(getByText('عادي')).toBeTruthy()
    expect(getByText('كويس')).toBeTruthy()
    expect(getByText('ممتاز')).toBeTruthy()
  })

  it('AC1: all five emoji characters render', () => {
    const { getByText } = renderWidget()
    expect(getByText('😡')).toBeTruthy()
    expect(getByText('😞')).toBeTruthy()
    expect(getByText('😐')).toBeTruthy()
    expect(getByText('😊')).toBeTruthy()
    expect(getByText('😍')).toBeTruthy()
  })

  // ── AC2: One-tap submit ──────────────────────────────────────────────────────
  it('AC2: tapping an emoji calls onSubmit with correct orderId and value', async () => {
    const { getByLabelText, onSubmit } = renderWidget()

    await act(async () => {
      fireEvent.press(getByLabelText('ممتاز'))
    })

    expect(onSubmit).toHaveBeenCalledWith(ORDER_ID, 5 as EmojiRatingValue, undefined)
  })

  it('AC2: shows thank-you message after successful submit', async () => {
    const { getByLabelText, findByText } = renderWidget()

    await act(async () => {
      fireEvent.press(getByLabelText('كويس'))
    })

    expect(await findByText('شكراً على تقييمك!')).toBeTruthy()
  })

  it('AC2: onDismiss is called after thank-you timeout', async () => {
    jest.useFakeTimers()
    const { getByLabelText, onDismiss } = renderWidget()

    await act(async () => {
      fireEvent.press(getByLabelText('ممتاز'))
    })

    // Fast-forward the thank-you timeout
    act(() => {
      jest.advanceTimersByTime(2000)
    })

    expect(onDismiss).toHaveBeenCalled()
    jest.useRealTimers()
  })

  // ── AC3: Dismiss without rating ──────────────────────────────────────────────
  it('AC3: pressing "تخطي" calls onDismiss without submitting', () => {
    const { getByText, onSubmit, onDismiss } = renderWidget()

    fireEvent.press(getByText('تخطي'))

    expect(onDismiss).toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  // ── AC5: Optional review ─────────────────────────────────────────────────────
  it('AC5: review text input is hidden by default', () => {
    const { queryByLabelText } = renderWidget()
    expect(queryByLabelText('مربع نص التعليق الاختياري')).toBeNull()
  })

  it('AC5: review toggle reveals text input', () => {
    const { getByText, getByLabelText } = renderWidget()

    fireEvent.press(getByText('أضف تعليقاً (اختياري)'))

    expect(getByLabelText('مربع نص التعليق الاختياري')).toBeTruthy()
  })

  it('AC5: review text is passed to onSubmit when provided', async () => {
    const { getByText, getByLabelText, onSubmit } = renderWidget()

    // Open review input
    fireEvent.press(getByText('أضف تعليقاً (اختياري)'))
    fireEvent.changeText(getByLabelText('مربع نص التعليق الاختياري'), 'رائع جداً')

    await act(async () => {
      fireEvent.press(getByLabelText('ممتاز'))
    })

    expect(onSubmit).toHaveBeenCalledWith(ORDER_ID, 5 as EmojiRatingValue, 'رائع جداً')
  })

  // ── Error display ─────────────────────────────────────────────────────────────
  it('displays submitError message when provided', () => {
    const { getByRole } = renderWidget({ submitError: 'حصل خطأ، حاول تاني' })
    expect(getByRole('alert')).toBeTruthy()
  })

  // ── Submitting state ──────────────────────────────────────────────────────────
  it('emoji buttons are disabled while isSubmitting', () => {
    const { getAllByRole } = renderWidget({ isSubmitting: true })
    const radioButtons = getAllByRole('radio')
    radioButtons.forEach((btn) => {
      expect(btn.props.accessibilityState?.disabled).toBe(true)
    })
  })

  // ── Not visible ───────────────────────────────────────────────────────────────
  it('renders nothing when visible is false', () => {
    const { queryByText } = renderWidget({ visible: false })
    expect(queryByText('كيف كانت توصيلتك؟')).toBeNull()
  })
})
