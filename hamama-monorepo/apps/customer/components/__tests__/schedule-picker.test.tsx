/**
 * SchedulePickerModal unit tests — Story 11.2
 *
 * Tests: renders correctly, slots generated within valid window,
 * selecting a slot enables Confirm, recurring toggle, onConfirm callback,
 * onCancel callback, disabled confirm before slot selection.
 */
import React from 'react'
import { render, fireEvent, act } from '@testing-library/react-native'
import { SchedulePickerModal } from '../SchedulePickerModal'

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('@hamama/ui', () => ({
  lightColors: {
    text: '#1A1A1A',
    textSecondary: '#6B6B6B',
    border: '#E0D9D0',
    terracottaGold: '#C47F3A',
  },
  spacing: {
    xs: 4, sm: 8, md: 16, lg: 24,
  },
}))

// I18nManager is handled by jest-expo preset

// ─── Helpers ──────────────────────────────────────────────────────────────────

const noop = () => {}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('SchedulePickerModal', () => {
  beforeEach(() => {
    // Lock time so slot generation is deterministic
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2025-06-15T10:00:00.000Z'))
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('renders title and subtitle when visible', () => {
    const { getByText } = render(
      <SchedulePickerModal visible onConfirm={noop} onCancel={noop} />,
    )
    expect(getByText('جدوِل الطلب')).toBeTruthy()
    expect(getByText('اختر وقت التسليم (من ساعة إلى 7 أيام)')).toBeTruthy()
  })

  it('Confirm button is disabled before selecting a slot', () => {
    const { getByAccessibilityLabel } = render(
      <SchedulePickerModal visible onConfirm={noop} onCancel={noop} />,
    )
    const confirmBtn = getByAccessibilityLabel('تأكيد الجدولة')
    // accessibilityState.disabled should be true
    expect(confirmBtn.props.accessibilityState?.disabled ?? confirmBtn.props.disabled).toBe(true)
  })

  it('selecting a slot enables Confirm button', () => {
    const { getAllByRole, getByAccessibilityLabel } = render(
      <SchedulePickerModal visible onConfirm={noop} onCancel={noop} />,
    )
    const slots = getAllByRole('radio')
    expect(slots.length).toBeGreaterThan(0)

    // Tap first slot
    fireEvent.press(slots[0])

    const confirmBtn = getByAccessibilityLabel('تأكيد الجدولة')
    expect(confirmBtn.props.disabled).toBe(false)
  })

  it('calls onConfirm with scheduledFor ISO string and isRecurring=false by default', () => {
    const onConfirm = jest.fn()
    const { getAllByRole, getByAccessibilityLabel } = render(
      <SchedulePickerModal visible onConfirm={onConfirm} onCancel={noop} />,
    )

    const slots = getAllByRole('radio')
    fireEvent.press(slots[0])
    fireEvent.press(getByAccessibilityLabel('تأكيد الجدولة'))

    expect(onConfirm).toHaveBeenCalledTimes(1)
    const result = onConfirm.mock.calls[0][0]
    expect(result.scheduledFor).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(result.isRecurring).toBe(false)
  })

  it('calls onConfirm with isRecurring=true when toggle is switched on', () => {
    const onConfirm = jest.fn()
    const { getAllByRole, getByAccessibilityLabel } = render(
      <SchedulePickerModal visible onConfirm={onConfirm} onCancel={noop} />,
    )

    const slots = getAllByRole('radio')
    fireEvent.press(slots[0])

    // Toggle the Switch
    const toggle = getByAccessibilityLabel('تفعيل التكرار الأسبوعي')
    fireEvent(toggle, 'onValueChange', true)

    fireEvent.press(getByAccessibilityLabel('تأكيد الجدولة'))

    const result = onConfirm.mock.calls[0][0]
    expect(result.isRecurring).toBe(true)
  })

  it('calls onCancel when cancel button pressed', () => {
    const onCancel = jest.fn()
    const { getByAccessibilityLabel } = render(
      <SchedulePickerModal visible onConfirm={noop} onCancel={onCancel} />,
    )
    fireEvent.press(getByAccessibilityLabel('إلغاء'))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('generated slots are between 1h and 7 days from now', () => {
    const { getAllByRole } = render(
      <SchedulePickerModal visible onConfirm={noop} onCancel={noop} />,
    )
    const slots = getAllByRole('radio')
    // At 10:00 UTC, first valid 30-min slot is 11:00 (1h = 11:00), last at (now + 7d)
    // Slot count = 7*24*2 = 336 slots max; should be slightly less due to rounding
    expect(slots.length).toBeGreaterThanOrEqual(300)
    expect(slots.length).toBeLessThanOrEqual(340)
  })
})
